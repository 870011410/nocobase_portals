import {
  defineAppConfig,
  envBoolean,
  envString,
  type AppConfigFactory,
} from '@nocobase/app-server/config';
import type { AppIdentityConfig } from '@nocobase/app-server/config';
import {
  joinBasePath,
  normalizeBasePath,
  resolveAppNameFromBasePath,
} from '@nocobase/app-server/support';

const app: AppConfigFactory<AppIdentityConfig> = defineAppConfig<
  AppIdentityConfig & { testData?: string; qualitySeedPassword?: string }
>({
  validate(config, context) {
    if (config.testData !== undefined && config.testData !== 'quality')
      context.error('testData', 'Use quality or omit the setting.');
  },
  env: {
    QUALITY_SEED_PASSWORD: envString('qualitySeedPassword', {
      required: false,
      secret: true,
      description: 'Password for isolated quality test identities.',
    }),
    APP_TEST_DATA: envString('testData', {
      description: 'Generate the isolated permission fixtures (quality).',
      required: false,
    }),
    APP_PUBLIC_ORIGIN: envString('publicOrigin', {
      description:
        'The origin browsers reach the application at, such as https://apps.example.com, for callbacks and redirects.',
      required: false,
    }),
    APP_SAMPLE_DATA: envBoolean('sampleData', {
      description:
        'Run outstanding sample seeds and service registrations. Successful runs are recorded in seed history.',
      required: false,
    }),
  },
  defaults: (runtime) => {
    const { routing } = runtime;
    const publicBasePath = normalizeBasePath(routing.publicBasePath);
    return {
      name: routing.name || resolveAppNameFromBasePath(publicBasePath, 'main'),
      publicBasePath,
      internalBasePath: routing.internalBasePath,
      publicApiUrl: joinBasePath(publicBasePath, '/api'),
    };
  },
});

export default app;
