/**
 * Environment configuration for different SDP deployments.
 * Switch environments via SDP_ENVIRONMENT env variable.
 */

interface EnvironmentConfig {
  baseUrl: string;
  name: string;
  timeout: number;
}

const environments: Record<string, EnvironmentConfig> = {
  dev: {
    baseUrl: 'http://localhost:8080',
    name: 'Development',
    timeout: 30_000,
  },
  staging: {
    baseUrl: 'https://sdp-staging.example.com',
    name: 'Staging',
    timeout: 60_000,
  },
  production: {
    baseUrl: 'https://sdp.example.com',
    name: 'Production',
    timeout: 60_000,
  },
};

/**
 * Get the current environment configuration based on SDP_ENVIRONMENT variable
 */
export function getEnvironmentConfig(): EnvironmentConfig {
  const env = process.env.SDP_ENVIRONMENT || 'staging';
  const config = environments[env];

  if (!config) {
    throw new Error(
      `Unknown environment "${env}". Valid options: ${Object.keys(environments).join(', ')}`
    );
  }

  return config;
}

export { environments };
export type { EnvironmentConfig };
