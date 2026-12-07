/**
 * FlowCanvas - Application Server Entry Point
 */

import { createServerApp } from './src/appServer.js';

const { server, config } = createServerApp();

server.listen(config.port, config.host, () => {
  console.log('====================================================');
  console.log('FlowCanvas Server is running!');
  console.log(`Local URL: http://${config.host === '0.0.0.0' ? 'localhost' : config.host}:${config.port}`);
  console.log(`Auth Mode: ${config.authMode} | Storage Driver: ${config.storageDriver}`);
  console.log('Press Ctrl+C to stop.');
  console.log('====================================================');
});
