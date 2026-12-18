import http from 'node:http';
import { exec } from 'node:child_process';

const port = Number(process.argv[2]) || 3000;
const targetUrl = `http://localhost:${port}`;
const checkUrl = `http://127.0.0.1:${port}/`;

function openBrowser(url) {
  if (process.platform === 'win32') {
    exec(`start "" "${url}"`, { shell: 'cmd.exe' });
  } else if (process.platform === 'darwin') {
    exec(`open "${url}"`);
  } else {
    exec(`xdg-open "${url}"`);
  }
}

let attempts = 0;
const maxAttempts = 90; // up to 45 seconds

const timer = setInterval(() => {
  attempts += 1;
  const req = http.get(checkUrl, (res) => {
    res.resume();
    clearInterval(timer);
    openBrowser(targetUrl);
  });

  req.on('error', () => {
    if (attempts >= maxAttempts) {
      clearInterval(timer);
    }
  });

  req.setTimeout(1000, () => {
    req.destroy();
  });
}, 500);
