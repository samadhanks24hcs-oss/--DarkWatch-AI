import { FeedItem } from '../types';

export interface FeedAdapterDescriptor {
  id: string;
  name: string;
  classification: FeedItem['sourceClassification'];
  status: 'local-ready' | 'offline-adapter';
  description: string;
  endpointNote: string;
}

/**
 * Modular source adapters registry.
 * External public advisory APIs are declared cleanly without claiming
 * unauthorized access or live Tor marketplace scraping.
 */
export const FEED_ADAPTERS: FeedAdapterDescriptor[] = [
  {
    id: 'simulated-darkweb',
    name: 'Simulated Dark-Web Monitoring',
    classification: 'Simulated Intelligence',
    status: 'local-ready',
    description:
      'Local educational dataset simulating dark-web mention alerts for defensive training.',
    endpointNote: 'Runs entirely offline from local dataset.',
  },
  {
    id: 'cisa-advisories',
    name: 'CISA Advisories Adapter',
    classification: 'Authorized Public Feed',
    status: 'offline-adapter',
    description:
      'Modular integration slot for authorized public CISA cybersecurity advisories.',
    endpointNote:
      'External live fetch requires CORS-enabled backend proxy; using sample local records.',
  },
  {
    id: 'nvd-cve',
    name: 'NVD CVE Feed Adapter',
    classification: 'Public Advisory Example',
    status: 'offline-adapter',
    description:
      'Modular integration slot for NIST National Vulnerability Database public JSON feeds.',
    endpointNote:
      'External live sync disabled in standalone browser mode; showing fictional example records.',
  },
  {
    id: 'cert-in',
    name: 'CERT-In Advisories Adapter',
    classification: 'Authorized Public Feed',
    status: 'offline-adapter',
    description:
      'Placeholder adapter for authorized CERT-In public advisories where permitted.',
    endpointNote:
      'External feed unavailable in local preview; falls back gracefully to cached examples.',
  },
  {
    id: 'user-imported',
    name: 'User-Imported Reports',
    classification: 'User-Imported Report',
    status: 'local-ready',
    description:
      'Reports promoted from the File Analysis Center or manually added by analysts.',
    endpointNote: 'Stored in your browser account workspace.',
  },
];

export async function checkAdapterAvailability(
  adapterId: string
): Promise<{ available: boolean; message: string }> {
  const adapter = FEED_ADAPTERS.find((a) => a.id === adapterId);
  if (!adapter) {
    return { available: false, message: 'Unknown intelligence source adapter.' };
  }
  if (adapter.status === 'local-ready') {
    return {
      available: true,
      message: `${adapter.name} is ready using local browser storage.`,
    };
  }
  return {
    available: false,
    message: `${adapter.name} requires an authorized backend proxy in deployment. Displaying local sample records safely.`,
  };
}
