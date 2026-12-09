import React, { SVGAttributes } from 'react';

type IconProps = SVGAttributes<SVGElement>;

/**
 * Generic outline icons, drawn on a 24×24 grid with the current text color.
 */
const Icon: React.FunctionComponent<IconProps & { paths: string[] }> = ({
  paths,
  ...props
}) => (
  <svg
    viewBox="0 0 24 24"
    width="1em"
    height="1em"
    fill="none"
    stroke="currentColor"
    strokeWidth={1.75}
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
    focusable="false"
    xmlns="http://www.w3.org/2000/svg"
    {...props}
  >
    {paths.map((d) => (
      <path key={d} d={d} />
    ))}
  </svg>
);

export const SparklesIcon = (props: IconProps) => (
  <Icon
    {...props}
    paths={[
      'M10 3l1.6 4.4L16 9l-4.4 1.6L10 15l-1.6-4.4L4 9l4.4-1.6L10 3z',
      'M18 14l.8 2.2L21 17l-2.2.8L18 20l-.8-2.2L15 17l2.2-.8L18 14z',
    ]}
  />
);

export const ChevronDownIcon = (props: IconProps) => (
  <Icon {...props} paths={['M6 9l6 6 6-6']} />
);

export const ChatIcon = (props: IconProps) => (
  <Icon
    {...props}
    paths={[
      'M21 12c0 4.4-4 8-9 8-1.5 0-2.9-.3-4.1-.9L3 20l1.3-3.9C3.5 14.9 3 13.5 3 12c0-4.4 4-8 9-8s9 3.6 9 8z',
    ]}
  />
);

export const CodeEditorIcon = (props: IconProps) => (
  <Icon
    {...props}
    paths={['M8 9l-4 3 4 3', 'M16 9l4 3-4 3', 'M13.5 5l-3 14']}
  />
);

export const PlugIcon = (props: IconProps) => (
  <Icon
    {...props}
    paths={['M9 7V3', 'M15 7V3', 'M7 7h10v4a5 5 0 01-10 0V7z', 'M12 16v5']}
  />
);

export const DocumentIcon = (props: IconProps) => (
  <Icon
    {...props}
    paths={[
      'M14 3H7a1 1 0 00-1 1v16a1 1 0 001 1h10a1 1 0 001-1V7l-4-4z',
      'M14 3v4h4',
      'M9 13h6',
      'M9 17h4',
    ]}
  />
);

export const CopyIcon = (props: IconProps) => (
  <Icon
    {...props}
    paths={[
      'M9 9h10a1 1 0 011 1v10a1 1 0 01-1 1H9a1 1 0 01-1-1V10a1 1 0 011-1z',
      'M5 15H4a1 1 0 01-1-1V4a1 1 0 011-1h10a1 1 0 011 1v1',
    ]}
  />
);

export const DownloadIcon = (props: IconProps) => (
  <Icon {...props} paths={['M12 4v11', 'M7 10l5 5 5-5', 'M5 20h14']} />
);

export const ExternalLinkIcon = (props: IconProps) => (
  <Icon
    {...props}
    paths={[
      'M14 4h6v6',
      'M20 4l-9 9',
      'M18 14v5a1 1 0 01-1 1H5a1 1 0 01-1-1V7a1 1 0 011-1h5',
    ]}
  />
);
