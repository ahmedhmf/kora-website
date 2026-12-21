import { mergeApplicationConfig, ApplicationConfig } from '@angular/core';
import { provideServerRendering, withRoutes } from '@angular/ssr';
import { appConfig } from './app.config';
import snapshot from './features/storefront/storefront-snapshot.json';
import { STOREFRONT_PRERENDER, StorefrontSnapshot } from './features/storefront/storefront-prerender';
import { serverRoutes } from './app.routes.server';

const serverConfig: ApplicationConfig = {
  providers: [
    { provide: STOREFRONT_PRERENDER, useValue: snapshot as StorefrontSnapshot },
    provideServerRendering(withRoutes(serverRoutes))
  ]
};

export const config = mergeApplicationConfig(appConfig, serverConfig);
