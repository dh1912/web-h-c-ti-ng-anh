import {defineConfig} from '@playwright/test';
export default defineConfig({
 testDir:'./tests/pwa',timeout:45000,
 use:{baseURL:'http://127.0.0.1:5181',channel:process.env.PW_CHANNEL||undefined},
 webServer:{command:'npm run preview -- --host 127.0.0.1 --port 5181 --strictPort',url:'http://127.0.0.1:5181',reuseExistingServer:false},
 reporter:'list'
});