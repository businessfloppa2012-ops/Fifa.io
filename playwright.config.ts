import {defineConfig,devices} from '@playwright/test';

export default defineConfig({
  testDir:'tests', testMatch:'*.spec.ts', timeout:50000, fullyParallel:false, workers:1,
  use:{baseURL:'http://127.0.0.1:4189',trace:'retain-on-failure',screenshot:'only-on-failure'},
  projects:[
    {name:'chromium',use:{...devices['Desktop Chrome']}},
    {name:'firefox',use:{...devices['Desktop Firefox']}},
    {name:'webkit',use:{...devices['Desktop Safari']}},
  ],
  webServer:{command:'npm start',url:'http://127.0.0.1:4189/health',reuseExistingServer:false,timeout:30000,
    env:{PORT:'4189',NODE_ENV:'test',DATABASE_URL:'file:./data/playwright.sqlite'}},
});
