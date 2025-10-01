// import express, { type Express } from "express";
// import fs from "fs";
// import path, { dirname } from "path";
// import { fileURLToPath } from "url";
// import { createServer as createViteServer, createLogger } from "vite";
// const __filename = fileURLToPath(import.meta.url);
// const __dirname = dirname(__filename);
// import { type Server } from "http";
// import viteConfig from "../vite.config";
// import { nanoid } from "nanoid";

// const viteLogger = createLogger();

// export function log(message: string, source = "express") {
//   const formattedTime = new Date().toLocaleTimeString("en-US", {
//     hour: "numeric",
//     minute: "2-digit",
//     second: "2-digit",
//     hour12: true,
//   });

//   console.log(`${formattedTime} [${source}] ${message}`);
// }

// export async function setupVite(app: Express, server: Server) {
//   const serverOptions = {
//     middlewareMode: true,
//     hmr: { server },
//     allowedHosts: true,
//   };

//   const vite = await createViteServer({
//     ...viteConfig,
//     configFile: false,
//     customLogger: {
//       ...viteLogger,
//       error: (msg, options) => {
//         viteLogger.error(msg, options);
//         process.exit(1);
//       },
//     },
//     server: serverOptions,
//     appType: "custom",
//   });

//   app.use(vite.middlewares);
//   app.use("*", async (req, res, next) => {
//     const url = req.originalUrl;

//     try {
//       const clientTemplate = path.resolve(
//         __dirname,
//         "..",
//         "client",
//         "index.html",
//       );

//       // always reload the index.html file from disk incase it changes
//       let template = await fs.promises.readFile(clientTemplate, "utf-8");
//       template = template.replace(
//         `src="/src/main.tsx"`,
//         `src="/src/main.tsx?v=${nanoid()}"`,
//       );
//       const page = await vite.transformIndexHtml(url, template);
//       res.status(200).set({ "Content-Type": "text/html" }).end(page);
//     } catch (e) {
//       vite.ssrFixStacktrace(e as Error);
//       next(e);
//     }
//   });
// }

// export function serveStatic(app: Express) {
//   const distPath = path.resolve(__dirname, "../dist");
//   const clientPath = path.join(distPath, "client");
//   const publicPath = path.join(distPath, "public");
  
//   // Ensure directories exist
//   [clientPath, publicPath].forEach(dir => {
//     if (!fs.existsSync(dir)) {
//       fs.mkdirSync(dir, { recursive: true });
//     }
//   });

//   // In production, serve from both client and public directories
//   if (process.env.NODE_ENV === 'production') {
//     app.use(express.static(clientPath));
//     app.use(express.static(publicPath));
//   }

//   // Serve index.html for all routes (SPA fallback)
//   app.use("*", (req, res) => {
//     try {
//       // Check in order: client/index.html -> public/index.html -> development index.html
//       const indexPaths = [
//         path.join(clientPath, "index.html"),
//         path.join(publicPath, "index.html"),
//         path.resolve(__dirname, "../client/index.html")
//       ];

//       for (const indexPath of indexPaths) {
//         if (fs.existsSync(indexPath)) {
//           return res.sendFile(indexPath);
//         }
//       }

//       // Fallback loading page
//       res.status(200).send(`
//         <!DOCTYPE html>
//         <html>
//           <head><title>Loading...</title></head>
//           <body>
//             <h1>Application is starting...</h1>
//             <p>Please wait while the build completes.</p>
//           </body>
//         </html>
//       `);
//     } catch (error) {
//       console.error('Error serving static files:', error);
//       res.status(500).send('Internal Server Error');
//     }
//   });
// }


// server/vite.ts
import express, { type Express } from 'express';
import fs from 'fs';
import path, { dirname } from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer, createLogger } from 'vite';
import { type Server } from 'http';
import viteConfig from '../vite.config';
import { nanoid } from 'nanoid';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const viteLogger = createLogger();

export function log(message: string, source = 'express') {
  const formattedTime = new Date().toLocaleTimeString('en-US', {
    hour: 'numeric',
    minute: '2-digit',
    second: '2-digit',
    hour12: true,
  });

  console.log(`${formattedTime} [${source}] ${message}`);
}

export async function setupVite(app: Express, server: Server) {
  const serverOptions = {
    middlewareMode: true,
    hmr: { server },
    allowedHosts: true,
  };

  const vite = await createViteServer({
    ...viteConfig,
    configFile: false,
    customLogger: {
      ...viteLogger,
      error: (msg, options) => {
        viteLogger.error(msg, options);
        process.exit(1);
      },
    },
    server: serverOptions,
    appType: 'custom',
  });

  app.use(vite.middlewares);
  
  // Only serve frontend for non-API routes
  app.use('*', async (req, res, next) => {
    // Skip API routes
    if (req.originalUrl.startsWith('/api/')) {
      return next();
    }
    
    const url = req.originalUrl;

    try {
      const clientTemplate = path.resolve(__dirname, '..', 'client', 'index.html');

      // Always reload the index.html file from disk in case it changes
      let template = await fs.promises.readFile(clientTemplate, 'utf-8');
      template = template.replace(
        `src="/src/main.tsx"`,
        `src="/src/main.tsx?v=${nanoid()}"`,
      );
      const page = await vite.transformIndexHtml(url, template);
      res.status(200).set({ 'Content-Type': 'text/html' }).end(page);
    } catch (e) {
      vite.ssrFixStacktrace(e as Error);
      next(e);
    }
  });
}

export function serveStatic(app: Express) {
  const publicPath = path.resolve(__dirname, '../public');

  // Verify dist/public exists
  if (!fs.existsSync(publicPath)) {
    console.error(`Public directory not found at: ${publicPath}`);
    throw new Error('Public directory missing. Ensure "npm run build" was successful.');
  }

  // Serve static assets from dist/public
  app.use(express.static(publicPath));

  // Serve dist/public/index.html for all non-API routes (SPA routing)
  app.get('*', (req, res) => {
    // Skip API routes
    if (req.originalUrl.startsWith('/api/')) {
      return res.status(404).json({ error: 'API endpoint not found' });
    }
    
    const indexPath = path.join(publicPath, 'index.html');
    if (fs.existsSync(indexPath)) {
      res.sendFile(indexPath);
    } else {
      console.error(`index.html not found at: ${indexPath}`);
      res.status(500).send(`
        <!DOCTYPE html>
        <html>
          <head><title>Error</title></head>
          <body>
            <h1>Server Error</h1>
            <p>index.html not found. Please run "npm run build".</p>
          </body>
        </html>
      `);
    }
  });
}
