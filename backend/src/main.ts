import { NestFactory } from '@nestjs/core';
import { ConfigService } from '@nestjs/config';
import { ValidationPipe } from '@nestjs/common';
import express from 'express';
import helmet from 'helmet';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { apiReference } from '@scalar/nestjs-api-reference';
import type { NextFunction, Request, Response } from 'express';
import { AppModule } from './app.module';
import { PrismaService } from './prisma/prisma.service';

async function bootstrap() {
  const app = await NestFactory.create(AppModule, { logger: ['error', 'warn'], bodyParser: false });
  app.use(express.json({ limit: '6mb' }));
  app.use(express.urlencoded({ extended: true, limit: '6mb' }));
  const configService = app.get(ConfigService);
  const prisma = app.get(PrismaService);
  app.getHttpAdapter().getInstance().set('trust proxy', true);
  app.setGlobalPrefix('api');
  app.use(helmet());
  const origins = (configService.get<string>('security.corsOrigins') || '').split(',').map((origin) => origin.trim()).filter(Boolean);
  app.enableCors({ origin: origins });
  app.use((request: Request, response: Response, next: NextFunction) => {
    if (request.method === 'GET' && request.originalUrl.startsWith('/api/')) {
      response.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
    }
    next();
  });
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }));
  const swaggerConfig = new DocumentBuilder()
    .setTitle('Mohammednur Seid Portfolio API')
    .setDescription(
      'Public portfolio and administration API for Mohammednur Seid.\n\n' +
      'The **About** section provides the public profile, tagline, roles, contact email, and social links used by the portfolio.',
    )
    .setVersion('1.0.0')
    .addBearerAuth()
    .addTag('Health', 'Check that the API is responding and whether its database connection is available.')
    .addTag('Auth', 'Authenticate the administrator and inspect the current bearer-token identity.')
    .addTag('Projects', 'Read public project content and manage projects with administrator authentication.')
    .addTag('Skills', 'Read public skill content and manage skills with administrator authentication.')
    .addTag('Services', 'Read public service content and manage services with administrator authentication.')
    .addTag('About', 'Read public profile and roles, or manage profile settings as the administrator.')
    .addTag('Contact', 'Submit a public contact message from the portfolio.')
    .addTag('Analytics', 'Record anonymous page views and read public or administrator analytics.')
    .addTag('Messages', 'Review and manage contact messages with administrator authentication.')
    .addTag('Stats', 'Read public aggregate counts for projects, skills, and services.')
    .build();
  const openApiDocument = SwaggerModule.createDocument(app, swaggerConfig);
  const docsCsp = "default-src 'self'; script-src 'self' 'unsafe-inline' https://cdn.jsdelivr.net; style-src 'self' 'unsafe-inline' https://cdn.jsdelivr.net https://fonts.scalar.com; img-src 'self' data: https:; font-src 'self' data: https://cdn.jsdelivr.net https://fonts.scalar.com; connect-src 'self' https:;";
  const httpServer = app.getHttpAdapter().getInstance();
  httpServer.use('/docs', (_request: Request, response: Response, next: NextFunction) => {
    response.setHeader('Content-Security-Policy', docsCsp);
    next();
  }, apiReference({
    content: openApiDocument,
    theme: 'purple',
    darkMode: true,
    cdn: 'https://cdn.jsdelivr.net/npm/@scalar/api-reference',
  }));
  httpServer.get('/docs-json', (_request: Request, response: Response) => response.json(openApiDocument));
  httpServer.get('/', (_request: Request, response: Response) => response.redirect(302, '/docs'));

  const port = configService.get<number>('port') || 3000;
  let databaseConnected = true;
  try {
    await prisma.$queryRaw`SELECT 1`;
  } catch {
    databaseConnected = false;
  }

  try {
    await app.listen(port);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'EADDRINUSE') {
      console.error(`Port ${port} is already in use. Run: fuser -k ${port}/tcp`);
      process.exitCode = 1;
      await app.close();
      return;
    }
    throw error;
  }

  console.log(
    [
      'Backend running',
      `Database: ${databaseConnected ? 'connected' : 'FAILED'}`,
      `Server URL: http://localhost:${port}`,
      `API base URL: http://localhost:${port}/api`,
      `Swagger docs URL: http://localhost:${port}/docs`,
      `Health URL: http://localhost:${port}/api/health`,
    ].join('\n'),
  );
}

bootstrap();
