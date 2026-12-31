import { SchemaInterface } from '@asyncapi/parser';

import { SchemaHelpers } from '../helpers/schema';
import { DEFAULT_SCHEMA_DEPTH } from './types';
import { blocks, escapeCell, inlineCode, nestMarkdown, table } from './utils';

export interface SchemaRow {
  path: string;
  type: string;
  required: boolean;
  description?: string;
  constraints: string[];
}

export interface SchemaToMarkdownOptions {
  /** How many levels of nested properties to list. Defaults to 5. */
  depth?: number;
}

const CIRCULAR_SUFFIX = ' [CIRCULAR]';
const DEPTH_LIMIT_NOTE = 'nested fields omitted';

function joinPath(parent: string, child: string): string {
  if (!parent) {
    return child;
  }
  if (child.startsWith('[')) {
    return `${parent}${child}`;
  }
  return `${parent}.${child}`;
}

function formatValue(value: unknown): string {
  return inlineCode(SchemaHelpers.prettifyValue(value));
}

export function schemaType(schema: SchemaInterface): string {
  const type = SchemaHelpers.toSchemaType(schema);
  return schema.isCircular() ? `${type}${CIRCULAR_SUFFIX}` : type;
}

/**
 * Every constraint a reader needs to build a valid value, in a short form.
 */
export function schemaConstraints(schema: SchemaInterface): string[] {
  if (schema.isBooleanSchema()) {
    return [];
  }
  const constraints = [...SchemaHelpers.humanizeConstraints(schema)];

  const format = schema.format();
  if (format) {
    constraints.push(`format: ${inlineCode(format)}`);
  }
  const pattern = schema.pattern();
  if (pattern) {
    constraints.push(`pattern: ${inlineCode(pattern)}`);
  }
  const enumValues = schema.enum();
  if (Array.isArray(enumValues) && enumValues.length > 0) {
    constraints.push(`one of: ${enumValues.map(formatValue).join(', ')}`);
  }
  if (schema.const() !== undefined) {
    constraints.push(`const: ${formatValue(schema.const())}`);
  }
  if (schema.default() !== undefined) {
    constraints.push(`default: ${formatValue(schema.default())}`);
  }
  if (schema.additionalProperties() === false) {
    constraints.push('no additional properties');
  }
  // The parser's contains() accessor only exposes object subschemas.
  const contains = schema.json<{ contains?: unknown }>().contains;
  if (contains === true) {
    constraints.push('contains: at least one array item is required');
  } else if (contains === false) {
    constraints.push('contains: no array can satisfy this constraint');
  }
  if (schema.deprecated()) {
    constraints.push('deprecated');
  }
  if (schema.readOnly()) {
    constraints.push('read-only');
  }
  if (schema.writeOnly()) {
    constraints.push('write-only');
  }
  const location: unknown = schema
    .extensions()
    .get(SchemaHelpers.extParameterLocation)
    ?.value();
  if (typeof location === 'string' && location) {
    constraints.push(`location: ${inlineCode(location)}`);
  }
  return constraints;
}

interface Child {
  key: string;
  schema: SchemaInterface;
  required: boolean;
  constraint?: string;
}

/**
 * Names the schema requires, including those listed in its `allOf` members,
 * which describe the same value.
 */
function requiredNames(
  schema: SchemaInterface,
  seen = new Set<unknown>(),
): string[] {
  if (schema.isBooleanSchema() || seen.has(schema.json())) {
    return [];
  }
  seen.add(schema.json());
  return [
    ...(schema.required() ?? []),
    ...(schema.allOf() ?? []).flatMap((member) => requiredNames(member, seen)),
  ];
}

function childrenOf(
  schema: SchemaInterface,
  inheritedRequired: string[] = [],
): {
  merged: SchemaInterface[];
  children: Child[];
} {
  if (schema.isBooleanSchema()) {
    return { merged: [], children: [] };
  }
  const children: Child[] = [];
  const required = [...inheritedRequired, ...requiredNames(schema)];

  Object.entries(schema.properties() ?? {}).forEach(([name, property]) => {
    children.push({
      key: name,
      schema: property,
      required: required.includes(name),
    });
  });
  Object.entries(schema.patternProperties() ?? {}).forEach(
    ([pattern, property]) => {
      children.push({ key: `{${pattern}}`, schema: property, required: false });
    },
  );
  const additional = schema.additionalProperties();
  if (additional !== undefined && typeof additional !== 'boolean') {
    children.push({ key: '*', schema: additional, required: false });
  }

  const items = schema.items();
  if (Array.isArray(items)) {
    items.forEach((item, idx) => {
      children.push({ key: `[${idx}]`, schema: item, required: false });
    });
  } else if (items !== undefined) {
    children.push({ key: '[]', schema: items, required: false });
  }

  const contains = schema.contains();
  if (contains) {
    children.push({
      key: '[contains]',
      schema: contains,
      required: false,
      constraint: 'at least one array item must match this schema',
    });
  }

  (schema.oneOf() ?? []).forEach((variant, idx) => {
    children.push({ key: `oneOf[${idx}]`, schema: variant, required: false });
  });
  (schema.anyOf() ?? []).forEach((variant, idx) => {
    children.push({ key: `anyOf[${idx}]`, schema: variant, required: false });
  });

  // `allOf` members all apply to the same value, so their fields belong to
  // the parent path rather than to a sub-path.
  const merged = (schema.allOf() ?? []).filter(
    (member) => !member.isBooleanSchema(),
  );

  return { merged, children };
}

function hasChildren(schema: SchemaInterface): boolean {
  const { merged, children } = childrenOf(schema);
  return merged.length > 0 || children.length > 0;
}

/**
 * `allOf` members without fields of their own, such as
 * `{ type: 'integer', minimum: 18 }`, described as constraints so their type
 * and limits are not lost. Looks into nested `allOf` members too. A `false`
 * member allows no value and shows as `never`; a `true` member adds nothing.
 */
function allOfConstraints(
  schema: SchemaInterface,
  seen = new Set<unknown>(),
): string[] {
  if (schema.isBooleanSchema()) {
    return [];
  }
  return (schema.allOf() ?? []).flatMap((member) => {
    if (member.isBooleanSchema()) {
      return member.json() === false ? [`all of: ${inlineCode('never')}`] : [];
    }
    if (seen.has(member.json())) {
      return [];
    }
    seen.add(member.json());

    const nested = allOfConstraints(member, seen);
    if (childrenOf(member).children.length > 0) {
      // Its fields become rows of their own.
      return nested;
    }
    const constraints = schemaConstraints(member);
    if (member.type() === undefined && constraints.length === 0) {
      // Only wraps other members.
      return nested;
    }
    const details =
      constraints.length > 0 ? ` (${constraints.join('; ')})` : '';
    return [
      `all of: ${inlineCode(SchemaHelpers.toSchemaType(member))}${details}`,
      ...nested,
    ];
  });
}

/**
 * Flattens a schema into one row per nested field, with dotted paths.
 * The root schema itself is not a row: describe it separately.
 */
export function schemaToRows(
  schema: SchemaInterface,
  options: SchemaToMarkdownOptions = {},
): SchemaRow[] {
  const maxDepth = options.depth ?? DEFAULT_SCHEMA_DEPTH;
  const rows: SchemaRow[] = [];

  const walk = (
    current: SchemaInterface,
    path: string,
    depth: number,
    ancestors: Set<unknown>,
    // Names required by the object that `current` is an `allOf` member of.
    inheritedRequired: string[] = [],
  ) => {
    const { merged, children } = childrenOf(current, inheritedRequired);
    const required = [...inheritedRequired, ...requiredNames(current)];

    merged.forEach((member) => {
      if (member.isCircular() || ancestors.has(member.json())) {
        return;
      }
      const next = new Set(ancestors).add(member.json());
      walk(member, path, depth, next, required);
    });

    children.forEach((child) => {
      const childPath = joinPath(path, child.key);
      const isCircular =
        child.schema.isCircular() || ancestors.has(child.schema.json());
      const row: SchemaRow = {
        path: childPath,
        type: isCircular
          ? `${SchemaHelpers.toSchemaType(child.schema)}${CIRCULAR_SUFFIX}`
          : SchemaHelpers.toSchemaType(child.schema),
        required: child.required,
        description: child.schema.description(),
        constraints: [
          ...(child.constraint ? [child.constraint] : []),
          ...schemaConstraints(child.schema),
          ...allOfConstraints(child.schema),
        ],
      };
      rows.push(row);

      if (isCircular || !hasChildren(child.schema)) {
        return;
      }
      if (depth + 1 >= maxDepth) {
        row.constraints.push(DEPTH_LIMIT_NOTE);
        return;
      }
      const next = new Set(ancestors).add(child.schema.json());
      walk(child.schema, childPath, depth + 1, next);
    });
  };

  if (maxDepth > 0) {
    walk(schema, '', 0, new Set([schema.json()]));
  }
  return rows;
}

export function rowsToTable(rows: SchemaRow[]): string {
  return table(
    ['Field', 'Type', 'Required', 'Description', 'Constraints'],
    rows.map((row) => [
      // A pipe in a field name would split the cell, even in a code span.
      escapeCell(inlineCode(row.path)),
      escapeCell(row.type),
      row.required ? 'yes' : '',
      escapeCell(row.description),
      escapeCell(row.constraints.join('; ')),
    ]),
  );
}

/**
 * Renders a schema as a type line, its description and constraints, and a
 * table of its nested fields.
 */
export function schemaToMarkdown(
  schema: SchemaInterface | undefined,
  options: SchemaToMarkdownOptions = {},
): string {
  if (!schema) {
    return '';
  }
  const rootConstraints = [
    ...schemaConstraints(schema),
    ...allOfConstraints(schema),
  ];
  const rows = schemaToRows(schema, options);
  return blocks(
    `**Type:** ${inlineCode(schemaType(schema))}`,
    nestMarkdown(schema.description(), 6),
    rootConstraints.length > 0 &&
      `**Constraints:** ${rootConstraints.join('; ')}`,
    rows.length > 0 && rowsToTable(rows),
  );
}
