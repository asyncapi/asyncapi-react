import {
  SchemaInterface,
  ChannelParametersInterface,
  ServerVariablesInterface,
  SchemaV2 as SchemaClass,
  ExtensionInterface,
  ExtensionsInterface,
} from '@asyncapi/parser';

export enum SchemaCustomTypes {
  // for `true` and `{}` schemas
  ANY = 'any',
  // for schemas without `type` keyword
  RESTRICTED_ANY = 'restricted any',
  // for `false` and `{ not: {}, ... }` schemas
  NEVER = 'never',
  // for types that we cannot infer
  UNKNOWN = 'unknown',
}

const jsonSchemaTypes = [
  'string',
  'number',
  'integer',
  'boolean',
  'array',
  'object',
  'null',
];
const jsonSchemaKeywordTypes: Record<string, string> = {
  // string
  maxLength: 'string',
  minLength: 'string',
  pattern: 'string',
  contentMediaType: 'string',
  contentEncoding: 'string',
  // number
  multipleOf: 'number',
  maximum: 'number',
  exclusiveMaximum: 'number',
  minimum: 'number',
  exclusiveMinimum: 'number',
  // array
  items: 'array',
  maxItems: 'array',
  minItems: 'array',
  uniqueItems: 'array',
  contains: 'array',
  additionalItems: 'array',
  // object
  maxProperties: 'object',
  minProperties: 'object',
  required: 'object',
  properties: 'object',
  patternProperties: 'object',
  propertyNames: 'object',
  dependencies: 'object',
  additionalProperties: 'object',
};
const jsonSchemaKeywords = Object.keys(jsonSchemaKeywordTypes);

// eslint-disable-next-line @typescript-eslint/no-extraneous-class
export class SchemaHelpers {
  static extRenderAdditionalInfo = 'x-schema-private-render-additional-info';
  static extRawValue = 'x-schema-private-raw-value';
  static extParameterLocation = 'x-schema-private-parameter-location';

  /** Includes type comments separated from field comments by the Protobuf parser. */
  static getDescription(schema: SchemaInterface): string | undefined {
    const description = schema.description();
    const typeDescription: unknown = schema
      .extensions()
      .get('x-type-description')
      ?.value();

    if (
      typeof typeDescription !== 'string' ||
      !typeDescription.trim() ||
      typeDescription === description
    ) {
      return description;
    }

    return description
      ? `${description}\n\n${typeDescription}`
      : typeDescription;
  }

  static toSchemaType(schema: SchemaInterface): string {
    if (!schema || typeof schema.json !== 'function') {
      return SchemaCustomTypes.UNKNOWN;
    }
    if (schema.isBooleanSchema()) {
      if (schema.json() === true) {
        return SchemaCustomTypes.ANY;
      } else {
        return SchemaCustomTypes.NEVER;
      }
    }
    // handle case with `{}` schemas
    if (Object.keys(schema.json()).length === 0) {
      return SchemaCustomTypes.ANY;
    }
    // handle case with `{ not: {}, ... }` schemas
    const not = schema.not();
    if (not && this.inferType(not) === SchemaCustomTypes.ANY) {
      return SchemaCustomTypes.NEVER;
    }

    let type = this.inferType(schema);
    type = Array.isArray(type)
      ? type.map((t) => this.toType(t, schema)).join(' | ')
      : this.toType(type, schema);
    const combinedType = this.toCombinedType(schema);

    if (type && combinedType) {
      return `${type} ${combinedType}`;
    }
    if (combinedType) {
      return combinedType;
    }

    if (schema.title() && type !== schema.title()) {
      type += ' [' + schema.title() + ']';
    }
    return type;
  }

  static applicatorSchemaName(
    idx: number,
    firstCase: string,
    otherCases: string,
    title?: string,
  ) {
    let suffix = title ? ` ${title}:` : ':';
    if (suffix.startsWith(' <anonymous-schema-')) suffix = ' Anonymous Schema';
    if (idx === 0) {
      return `${firstCase}${suffix}`;
    } else {
      return `${otherCases}${suffix}`;
    }
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  static prettifyValue(value: any, strict = true): string {
    const typeOf = typeof value;
    if (typeOf === 'string') {
      // eslint-disable-next-line @typescript-eslint/no-unsafe-return
      return strict ? `"${value}"` : value;
    }
    if (typeOf === 'number' || typeOf === 'bigint' || typeOf === 'boolean') {
      return `${value}`;
    }
    if (Array.isArray(value)) {
      return `[${value.map((v) => this.prettifyValue(v, false)).join(',')}]`;
    }
    return JSON.stringify(value);
  }

  static humanizeConstraints(schema: SchemaInterface): string[] {
    const constraints: string[] = [];

    // related to number/integer
    const numberRange = this.humanizeNumberRangeConstraint(
      schema.minimum(),
      schema.exclusiveMinimum(),
      schema.maximum(),
      schema.exclusiveMaximum(),
    );
    if (numberRange !== undefined) {
      constraints.push(numberRange);
    }
    const multipleOfConstraint = this.humanizeMultipleOfConstraint(
      schema.multipleOf(),
    );
    if (multipleOfConstraint !== undefined) {
      constraints.push(multipleOfConstraint);
    }

    // related to string
    const stringRange = this.humanizeRangeConstraint(
      'characters',
      schema.minLength(),
      schema.maxLength(),
    );
    if (stringRange !== undefined) {
      constraints.push(stringRange);
    }

    // related to array
    const hasUniqueItems = schema.uniqueItems();
    const arrayRange = this.humanizeRangeConstraint(
      hasUniqueItems ? 'unique items' : 'items',
      schema.minItems(),
      schema.maxItems(),
    );
    if (arrayRange !== undefined) {
      constraints.push(arrayRange);
    }

    // related to object
    const objectRange = this.humanizeRangeConstraint(
      'properties',
      schema.minProperties(),
      schema.maxProperties(),
    );
    if (objectRange !== undefined) {
      constraints.push(objectRange);
    }

    return constraints;
  }

  static isExpandable(schema: SchemaInterface): boolean {
    let type = this.inferType(schema);
    type = Array.isArray(type) ? type : [type];
    if (type.includes('object') || type.includes('array')) {
      return true;
    }

    if (
      ((schema.oneOf() ??
        schema.anyOf() ??
        schema.allOf() ??
        Object.keys(schema.properties() ?? {}).length > 0) ||
        (schema.items() ?? schema.not() ?? schema.if() ?? schema.then())) ??
      schema.else()
    ) {
      return true;
    }

    const customExtensions = this.getCustomExtensions(schema);

    return !!(customExtensions && Object.keys(customExtensions).length);
  }

  static serverVariablesToSchema(
    urlVariables?: ServerVariablesInterface,
  ): SchemaInterface | undefined {
    if (!urlVariables || urlVariables.length === 0) {
      return undefined;
    }
    const obj: Record<string, Record<string, unknown>> = {};
    urlVariables.all().forEach((variable) => {
      obj[variable.id()] = { ...(variable.json() || {}) };
      obj[variable.id()].type = 'string';
    });

    const json = {
      type: 'object',
      properties: obj,
      required: Object.keys(obj),
      [this.extRenderAdditionalInfo]: false,
    };
    // eslint-disable-next-line @typescript-eslint/no-unsafe-argument, @typescript-eslint/no-explicit-any
    return new SchemaClass(json as any);
  }

  static parametersToSchema(
    parameters?: ChannelParametersInterface,
  ): SchemaInterface | undefined {
    if (!parameters || parameters.isEmpty()) {
      return undefined;
    }
    const obj: Record<string, Record<string, unknown>> = {};
    parameters.all().forEach((parameter) => {
      const parameterSchema = parameter.schema();
      obj[parameter.id()] = { ...(parameterSchema?.json() ?? {}) };
      obj[parameter.id()].description = parameter.hasDescription()
        ? parameter.description()
        : undefined;
      obj[parameter.id()][this.extParameterLocation] = parameter.hasLocation()
        ? parameter.location()
        : undefined;
    });

    const json = {
      type: 'object',
      properties: obj,
      required: Object.keys(obj),
      [this.extRenderAdditionalInfo]: false,
    };
    // eslint-disable-next-line @typescript-eslint/no-unsafe-argument, @typescript-eslint/no-explicit-any
    return new SchemaClass(json as any);
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  static jsonToSchema(value: any): any {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
    const json = this.jsonFieldToSchema(value);
    // eslint-disable-next-line @typescript-eslint/no-unsafe-argument
    return new SchemaClass(json);
  }

  /**
   * Retrieves from given value all custom extensions (value with key started by `x-`).
   * However, it skips those private extensions that begin with `x-parser-` and `x-schema-private-`.
   *
   * @param value
   */
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  static getCustomExtensions(value: any) {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access
    if (!value || typeof value.extensions !== 'function') {
      return;
    }
    // eslint-disable-next-line @typescript-eslint/no-unsafe-call, @typescript-eslint/no-unsafe-member-access
    const extensions = value.extensions() as ExtensionsInterface;
    const filteredExtensions: Record<string, unknown> = {};
    for (const ext of extensions.all()) {
      const extType = ext as ExtensionInterface;
      if (
        !extType.id().startsWith('x-parser-') &&
        !extType.id().startsWith('x-schema-private-')
      ) {
        filteredExtensions[extType.id()] = extType.value();
      }
    }
    return filteredExtensions;
  }

  /**
   * Retrieves from given schema all dependent required requires by given propertyName from `dependencies` object.
   *
   * @param propertyName
   * @param schema
   */
  static getDependentRequired(
    propertyName: string,
    schema: SchemaInterface,
  ): string[] | undefined {
    const dependentRequired: string[] = [];
    const dependencies = schema.dependencies();
    if (!dependencies) {
      return;
    }

    for (const [prop, array] of Object.entries(dependencies)) {
      if (Array.isArray(array) && array.includes(propertyName)) {
        dependentRequired.push(prop);
      }
    }
    return dependentRequired.length ? dependentRequired : undefined;
  }

  /**
   * Retrieves from given schema all dependent schemas from `dependencies` object.
   *
   * @param schema
   */
  static getDependentSchemas(
    schema: SchemaInterface,
  ): SchemaInterface | undefined {
    const dependencies = schema.dependencies();
    if (!dependencies) {
      return;
    }

    const records: Record<string, SchemaInterface> = {};
    for (const [prop, propSchema] of Object.entries(dependencies)) {
      if (typeof propSchema === 'object' && !Array.isArray(propSchema)) {
        records[prop] = propSchema;
      }
    }
    if (!Object.keys(records).length) {
      return undefined;
    }

    const json = {
      type: 'object',
      properties: Object.entries(records).reduce(
        (obj, [propertyName, propertySchema]) => {
          obj[propertyName] = {
            // @ts-expect-error add proper check
            ...propertySchema.json(),
          };
          return obj;
        },
        {} as Record<string, unknown>,
      ),
      [this.extRenderAdditionalInfo]: false,
    };
    // eslint-disable-next-line @typescript-eslint/no-unsafe-argument, @typescript-eslint/no-explicit-any
    return new SchemaClass(json as any);
  }

  private static toType(type: string, schema: SchemaInterface): string {
    if (schema.isCircular()) {
      return type;
    }
    if (type === 'array') {
      const items = schema.items();
      if (Array.isArray(items)) {
        return this.toItemsType(items, schema);
      }
      if (!items) {
        return `array<${SchemaCustomTypes.ANY}>`;
      }
      return `array<${this.toSchemaType(items) || SchemaCustomTypes.UNKNOWN}>`;
    }
    return type;
  }

  private static toItemsType(
    items: SchemaInterface[],
    schema: SchemaInterface,
  ): string {
    const types = items.map((item) => this.toSchemaType(item)).join(', ');
    const additionalItems = schema.additionalItems();
    if (additionalItems !== undefined && additionalItems !== false) {
      const additionalType =
        additionalItems === true
          ? SchemaCustomTypes.ANY
          : this.toSchemaType(additionalItems);
      return `tuple<${
        types || SchemaCustomTypes.UNKNOWN
      }, ...optional<${additionalType}>>`;
    }
    return `tuple<${types || SchemaCustomTypes.UNKNOWN}>`;
  }

  private static toCombinedType(schema: SchemaInterface): string | undefined {
    const oneOf = schema.oneOf();
    if (oneOf) {
      return 'oneOf';
    }
    if (schema.anyOf()) {
      return 'anyOf';
    }
    if (schema.allOf()) {
      return 'allOf';
    }
    return undefined;
  }

  // eslint-disable-next-line sonarjs/cognitive-complexity
  private static inferType(schema: SchemaInterface): string[] | string {
    let types = schema.type();

    if (types !== undefined) {
      if (Array.isArray(types)) {
        // if types have `integer` and `number` types, `integer` is unnecessary
        if (types.includes('integer') && types.includes('number')) {
          types = types.filter((t) => t !== 'integer');
        }
        return types.length === 1 ? types[0] : types;
      }
      return types;
    }

    // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
    const constValue = schema.const();
    if (constValue !== undefined) {
      return typeof constValue;
    }
    const enumValue = schema.enum();
    if (Array.isArray(enumValue) && enumValue.length) {
      const inferredType = Array.from(new Set(enumValue.map((e) => typeof e)));
      return inferredType.length === 1 ? inferredType[0] : inferredType;
    }

    const schemaKeys = Object.keys(schema.json() || {}) || [];
    const hasInferredTypes = jsonSchemaKeywords.some((key) =>
      schemaKeys.includes(key),
    );
    if (hasInferredTypes === true) {
      return SchemaCustomTypes.RESTRICTED_ANY;
    }
    if (this.toCombinedType(schema)) {
      return '';
    }
    return SchemaCustomTypes.ANY;
  }

  // eslint-disable-next-line sonarjs/cognitive-complexity
  private static humanizeNumberRangeConstraint(
    min: number | undefined,
    exclusiveMin: number | undefined,
    max: number | undefined,
    exclusiveMax: number | undefined,
  ): string | undefined {
    const hasExclusiveMin = exclusiveMin !== undefined;
    const hasMin = min !== undefined || hasExclusiveMin;
    const hasExclusiveMax = exclusiveMax !== undefined;
    const hasMax = max !== undefined || hasExclusiveMax;

    let numberRange;
    if (hasMin && hasMax) {
      // number range format: "0 <= value <= 1"
      numberRange = '';
      numberRange += hasExclusiveMin ? exclusiveMin : min;
      numberRange += hasExclusiveMin ? ' < ' : ' <= ';
      numberRange += 'value';
      numberRange += hasExclusiveMax ? ' < ' : ' <= ';
      numberRange += hasExclusiveMax ? exclusiveMax : max;
    } else if (hasMin) {
      numberRange = '';
      numberRange += hasExclusiveMin ? exclusiveMin : min;
      numberRange += hasExclusiveMin ? ' < ' : ' <= ';
      numberRange += 'value';
    } else if (hasMax) {
      numberRange = '';
      numberRange += 'value';
      numberRange += hasExclusiveMax ? ' < ' : ' <= ';
      numberRange += hasExclusiveMax ? exclusiveMax : max;
    }
    return numberRange;
  }

  private static humanizeMultipleOfConstraint(
    multipleOf: number | undefined,
  ): string | undefined {
    if (multipleOf === undefined) {
      return;
    }
    const strigifiedMultipleOf = multipleOf.toString(10);
    if (!/^0\.0*1$/.test(strigifiedMultipleOf)) {
      return `multiple of ${strigifiedMultipleOf}`;
    }
    return `decimal places <= ${strigifiedMultipleOf.split('.')[1].length}`;
  }

  private static humanizeRangeConstraint(
    description: string,
    min: number | undefined,
    max: number | undefined,
  ): string | undefined {
    let stringRange;
    if (min !== undefined && max !== undefined) {
      if (min === max) {
        stringRange = `${min} ${description}`;
      } else {
        stringRange = `[ ${min} .. ${max} ] ${description}`;
      }
    } else if (max !== undefined) {
      stringRange = `<= ${max} ${description}`;
    } else if (min !== undefined) {
      if (min === 1) {
        stringRange = 'non-empty';
      } else {
        stringRange = `>= ${min} ${description}`;
      }
    }
    return stringRange;
  }

  private static jsonFieldToSchema(
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    value: any,
    visitedInPath = new Set<object>(),
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
  ): any {
    // visitedInPath should never be passed as parameter.
    // it is meant for internal recursion limit tracking (add on entry, delete in finally)
    if (value === undefined || value === null) {
      return {
        type: 'string',
        const: '',
        [this.extRawValue]: true,
      };
    }
    if (typeof value !== 'object') {
      // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
      const str =
        // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access, @typescript-eslint/no-unsafe-call
        typeof value.toString === 'function' ? value.toString() : value;
      return {
        type: 'string',
        // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
        const: str,
        [this.extRawValue]: true,
      };
    }

    const valueObject = value as object;

    // Check if this object is already in the current path (circular reference)
    if (visitedInPath.has(valueObject)) {
      throw new Error(
        'too much recursion. Please check document for recursion.',
      );
    }

    visitedInPath.add(valueObject);
    try {
      if (this.isJSONSchema(value)) {
        return value;
      }
      if (Array.isArray(value)) {
        return {
          type: 'array',
          // eslint-disable-next-line @typescript-eslint/no-unsafe-return
          items: value.map((v) => this.jsonFieldToSchema(v, visitedInPath)),
          [this.extRenderAdditionalInfo]: false,
        };
      }
      return {
        type: 'object',
        // eslint-disable-next-line @typescript-eslint/no-unsafe-argument
        properties: Object.entries(value).reduce(
          (acc, [k, v]) => {
            acc[k] = this.jsonFieldToSchema(v, visitedInPath);
            return acc;
          },
          {} as Record<string, unknown>,
        ),
        [this.extRenderAdditionalInfo]: false,
      };
    } finally {
      visitedInPath.delete(valueObject);
    }
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private static isJSONSchema(value: any): boolean {
    // eslint-disable-next-line sonarjs/prefer-single-boolean-return
    if (
      value &&
      typeof value === 'object' &&
      // eslint-disable-next-line @typescript-eslint/no-unsafe-argument, @typescript-eslint/no-unsafe-member-access
      (jsonSchemaTypes.includes(value.type) ||
        // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access
        (Array.isArray(value.type) &&
          // eslint-disable-next-line @typescript-eslint/no-unsafe-call, @typescript-eslint/no-unsafe-member-access
          value.type.some((t: string) => !jsonSchemaTypes.includes(t))))
    ) {
      return true;
    }
    return false;
  }

  public static hasRules(
    schema: SchemaInterface,
    constraints: string[],
  ): boolean {
    return !!(
      /* eslint-disable @typescript-eslint/prefer-nullish-coalescing */
      (
        schema.format() ||
        schema.pattern() ||
        constraints.length > 0 ||
        schema.contentEncoding() ||
        schema.enum() ||
        schema.default() !== undefined ||
        schema.const() !== undefined
      )
      /* eslint-disable @typescript-eslint/prefer-nullish-coalescing */
    );
  }

  public static hasConditions(schema: SchemaInterface): boolean {
    const dependentSchemas = this.getDependentSchemas(schema);
    return !!(
      /* eslint-disable @typescript-eslint/prefer-nullish-coalescing */
      (
        schema.oneOf()?.length ||
        schema.anyOf()?.length ||
        schema.allOf()?.length ||
        schema.not() ||
        schema.propertyNames() ||
        schema.contains() ||
        schema.if() ||
        schema.then() ||
        schema.else() ||
        dependentSchemas
      )
      /* eslint-disable @typescript-eslint/prefer-nullish-coalescing */
    );
  }
}
