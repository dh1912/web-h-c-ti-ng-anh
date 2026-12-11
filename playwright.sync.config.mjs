import {defineConfig} from '@playwright/test';
export default defineConfig({
 testDir:'./tests/sync-ui',timeout:45000,workers:1,
 use:{baseURL:'http://127.0.0.1:5179',channel:process.env.PW_CHANNEL||undefined},
 webServer:{command:'npm run dev -- --host 127.0.0.1 --port 5179 --strictPort',url:'http://127.0.0.1:5179',reuseExistingServer:false,env:{VITE_AUTH_MODE:'production'}},
 reporter:'list'
});
