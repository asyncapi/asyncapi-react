/**
 * @jest-environment jsdom
 */

import React from 'react';
import { render, screen } from '@testing-library/react';
import { Parser } from '../../helpers/parser';
import { schemaToMarkdown } from '../../markdown/schemaToMarkdown';
import { Schema } from '../Schema/Schema';

test('preserves Protobuf field and type descriptions', async () => {
  const fieldDescription = 'Profile associated with this event.';
  const typeDescription = 'Describes a user profile.';
  const { asyncapi, error } = await Parser.parse({
    asyncapi: '2.6.0',
    info: { title: 'Protobuf descriptions', version: '1.0.0' },
    channels: {
      events: {
        publish: {
          message: {
            schemaFormat: 'application/vnd.google.protobuf;version=3',
            payload: [
              'syntax = "proto3";',
              `// ${typeDescription}`,
              'message Profile { string name = 1; }',
              'message Event {',
              `  // ${fieldDescription}`,
              '  Profile profile = 1;',
              '}',
            ].join('\n'),
          },
        },
      },
    },
  });

  expect(error).toBeUndefined();
  const payload = asyncapi?.operations().all()[0].messages().all()[0].payload();
  const profile = payload?.properties()?.profile;

  expect(profile?.description()).toBe(fieldDescription);
  expect(profile?.extensions().get('x-type-description')?.value()).toBe(
    typeDescription,
  );

  render(<Schema schema={profile} />);
  expect(screen.getByText(fieldDescription)).not.toBeNull();
  expect(screen.getByText(typeDescription)).not.toBeNull();

  const markdown = schemaToMarkdown(payload);
  expect(markdown).toContain(fieldDescription);
  expect(markdown).toContain(typeDescription);

  const rootMarkdown = schemaToMarkdown(profile);
  expect(rootMarkdown).toContain(fieldDescription);
  expect(rootMarkdown).toContain(typeDescription);
});
