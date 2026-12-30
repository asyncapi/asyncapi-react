import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import { OperationInterface } from '@asyncapi/parser';

import { CollapseButton, Markdown } from '../../components';
import { CopyIcon } from '../../components/icons';
import { useConfig, useSpec } from '../../contexts';
import { CodeSample, getOperationExamples } from '../../examples';
import { copyToClipboard } from '../../helpers/clipboard';
import { useTransientStatus } from '../../hooks/useTransientStatus';
import { fence } from '../../markdown/utils';

interface Props {
  operation: OperationInterface;
}

export const AGENT_TAB = 'agent';
export const CODE_LABEL = 'Code';

export const REPLY_NOTE =
  "This code sends the request but doesn't handle the reply yet. The agent prompt describes the reply.";

export const EXAMPLES_STATUS = {
  copied: 'Copied',
  copyFailed: 'Copy failed',
};

/**
 * A collapsed "Code" row in a message's Examples box, with code samples and
 * an agent prompt that implement the operation. Nothing is generated until
 * it is opened.
 */
export const OperationExamples: React.FunctionComponent<Props> = ({
  operation,
}) => {
  const config = useConfig();
  const initialExpand = config.expand?.operationExamples ?? false;
  const [expanded, setExpanded] = useState(initialExpand);
  const prevExpandRef = useRef(initialExpand);
  const panelId = useId();

  useEffect(() => {
    if (prevExpandRef.current !== initialExpand) {
      prevExpandRef.current = initialExpand;
      setExpanded(initialExpand);
    }
  }, [initialExpand]);

  return (
    <div className="mt-4">
      <div>
        <CollapseButton
          onClick={() => setExpanded((prev) => !prev)}
          expanded={expanded}
          aria-expanded={expanded}
          aria-controls={panelId}
          chevronProps={{ className: 'fill-current text-gray-200' }}
        >
          <span className="inline-block w-20 py-0.5 mr-1 text-gray-200 text-sm border text-center rounded focus:outline-none">
            {CODE_LABEL}
          </span>
        </CollapseButton>
      </div>
      <div id={panelId}>
        {expanded && <OperationExamplesBody operation={operation} />}
      </div>
    </div>
  );
};

interface Tab {
  id: string;
  label: string;
  samples: CodeSample[];
}

/** One tab per language, in asyncsnippet's order, then the agent prompt. */
function toTabs(samples: CodeSample[]): Tab[] {
  const tabs: Tab[] = [];
  samples.forEach((sample) => {
    const tab = tabs.find((t) => t.id === sample.targetId);
    if (tab) {
      tab.samples.push(sample);
    } else {
      tabs.push({
        id: sample.targetId,
        label: sample.languageLabel,
        samples: [sample],
      });
    }
  });
  tabs.push({ id: AGENT_TAB, label: 'Agent prompt', samples: [] });
  return tabs;
}

function protocolsOf(operation: OperationInterface): string[] {
  const protocols = operation
    .servers()
    .all()
    .map((server) => server.protocol())
    .filter(Boolean);
  return Array.from(new Set(protocols));
}

function emptyNote(
  operation: OperationInterface,
  skipped: { reason: string }[],
): string {
  if (skipped.length > 0) {
    return `Code samples could not be generated: ${skipped[0].reason}`;
  }
  const protocols = protocolsOf(operation);
  if (protocols.length > 0) {
    return `Code samples for ${protocols.join(', ')} aren't available yet. The agent prompt describes the operation instead.`;
  }
  return "Code samples aren't available for this operation. The agent prompt describes it instead.";
}

const OperationExamplesBody: React.FunctionComponent<Props> = ({
  operation,
}) => {
  const asyncapi = useSpec();
  const config = useConfig();
  const languages = config.examples?.languages;
  const schemaDepth = config.markdown?.schemaDepth;
  const raw: unknown = operation.json();
  const baseId = useId();
  const [status, setStatus] = useTransientStatus();

  const result = useMemo(() => {
    try {
      return {
        examples: getOperationExamples(asyncapi, operation, {
          config,
          schemaDepth,
          targets: languages,
        }),
      };
    } catch (error) {
      return {
        error: error instanceof Error ? error.message : String(error),
      };
    }
    // `operation` is rebuilt on every render; its raw object is stable.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [asyncapi, raw, config, schemaDepth, languages]);

  const tabs = useMemo(
    () => toTabs(result.examples?.samples ?? []),
    [result.examples],
  );
  const [selected, setSelected] = useState(tabs[0].id);
  const [clients, setClients] = useState<Record<string, string>>({});
  const tabRefs = useRef<Record<string, HTMLButtonElement | null>>({});

  if (!result.examples) {
    return (
      <p className="mt-4 text-sm text-gray-300">
        Could not generate examples: {result.error}
      </p>
    );
  }
  const { examples } = result;

  const tab = tabs.find((t) => t.id === selected) ?? tabs[0];
  const sample =
    tab.samples.find((s) => s.clientId === clients[tab.id]) ?? tab.samples[0];
  const text = sample ? sample.code : examples.agentPrompt;

  const select = (index: number) => {
    const next = tabs[(index + tabs.length) % tabs.length];
    setSelected(next.id);
    tabRefs.current[next.id]?.focus();
  };

  const onKeyDown = (event: React.KeyboardEvent, index: number) => {
    const moves: Record<string, number> = {
      ArrowRight: index + 1,
      ArrowLeft: index - 1,
      Home: 0,
      End: tabs.length - 1,
    };
    if (event.key in moves) {
      event.preventDefault();
      select(moves[event.key]);
    }
  };

  const copy = () => {
    copyToClipboard(text)
      .then((copied) =>
        setStatus(copied ? EXAMPLES_STATUS.copied : EXAMPLES_STATUS.copyFailed),
      )
      .catch(() => setStatus(EXAMPLES_STATUS.copyFailed));
  };

  const tabId = (id: string) => `${baseId}-tab-${id}`;
  const panelId = `${baseId}-panel`;
  const clientSelectId = `${baseId}-client`;

  return (
    <div className="mt-4">
      {examples.samples.length === 0 && (
        <p className="mb-4 text-sm text-gray-300">
          {emptyNote(operation, examples.skipped)}
        </p>
      )}
      {examples.samples.length > 0 && operation.reply() && (
        <p className="mb-4 text-sm text-gray-300">{REPLY_NOTE}</p>
      )}
      <div
        role="tablist"
        aria-label="Code samples"
        className="flex flex-wrap border-b border-gray-600"
      >
        {tabs.map((t, index) => (
          <button
            key={t.id}
            ref={(el) => {
              tabRefs.current[t.id] = el;
            }}
            id={tabId(t.id)}
            type="button"
            role="tab"
            aria-selected={t.id === tab.id}
            aria-controls={panelId}
            tabIndex={t.id === tab.id ? 0 : -1}
            onClick={() => setSelected(t.id)}
            onKeyDown={(event) => onKeyDown(event, index)}
            className={`px-3 py-1 -mb-px text-sm border-b-2 focus:outline-none focus:ring-2 focus:ring-purple-500 ${
              t.id === tab.id
                ? 'border-purple-400 text-white'
                : 'border-transparent text-gray-400 hover:text-gray-200'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>
      <div
        id={panelId}
        role="tabpanel"
        aria-labelledby={tabId(tab.id)}
        tabIndex={0}
        className="mt-3 focus:outline-none"
      >
        <div className="flex items-center justify-between mb-2">
          {tab.samples.length > 1 ? (
            <div className="text-sm text-gray-300">
              <label htmlFor={clientSelectId} className="mr-2">
                Library
              </label>
              <select
                id={clientSelectId}
                value={sample?.clientId}
                onChange={(event) =>
                  setClients((prev) => ({
                    ...prev,
                    [tab.id]: event.target.value,
                  }))
                }
                className="bg-gray-700 text-gray-200 border border-gray-600 rounded px-2 py-0.5"
              >
                {tab.samples.map((s) => (
                  <option key={s.clientId} value={s.clientId}>
                    {s.clientLabel}
                  </option>
                ))}
              </select>
            </div>
          ) : (
            <span className="text-sm text-gray-400">
              {sample
                ? sample.clientLabel
                : 'Paste into an AI agent to implement this operation.'}
            </span>
          )}
          <div className="flex items-center">
            <span
              aria-live="polite"
              className="mr-2 text-xs text-gray-300"
              data-testid="examples-status"
            >
              {status}
            </span>
            <button
              type="button"
              onClick={copy}
              aria-label={sample ? 'Copy code' : 'Copy agent prompt'}
              title={sample ? 'Copy code' : 'Copy agent prompt'}
              className="p-1 text-gray-300 hover:text-white rounded focus:outline-none focus:ring-2 focus:ring-purple-500"
            >
              <CopyIcon />
            </button>
          </div>
        </div>
        <div className="max-h-96 overflow-auto">
          {sample ? (
            <Markdown>{fence(sample.code, sample.language)}</Markdown>
          ) : (
            <pre className="text-xs text-gray-200 whitespace-pre-wrap">
              {examples.agentPrompt}
            </pre>
          )}
        </div>
      </div>
    </div>
  );
};
