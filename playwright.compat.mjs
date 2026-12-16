import base from './playwright.config.mjs';
import {devices} from '@playwright/test';

// A small compatibility pass uses the same release, fixtures and assertions.
export default {
  ...base,
  retries:0,
  timeout:90000,
  grep:/12\.0\.1 temporary seating|12\.7 six primary|12\.8 |12\.9 deterministic|13\.0 ten independently|Seating priorities preview a class-only|review a swap, save|name lists stack examples|recheck places a waiting student|compare the closest pair|resaving an unchanged need rotates|a newly required accessible desk|both lists and histories change together|fill patterns use the room front|zigzag offsets every second row|Front Support reserves seats|a nearby request from a locked student|the nearby list keeps filtered names|both classmate lists fit/,
  projects:[
    {name:'firefox',use:{...devices['Desktop Firefox']}},
    {name:'webkit-tablet',use:{...devices['iPad (gen 7)'],browserName:'webkit'}},
    {name:'edge',use:{...devices['Desktop Edge'],channel:'msedge'}}
  ]
};
