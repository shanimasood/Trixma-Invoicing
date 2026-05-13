import { RequestMethod, ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { NestExpressApplication } from '@nestjs/platform-express';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import { join } from 'path';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);

  // crossOriginResourcePolicy must be cross-origin so the mobile app
  // (running on a different host than the backend) can fetch images from /uploads.
  app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
  // Required by the client-portal pages: portal session is an HTTP-only cookie.
  app.use(cookieParser());
  app.enableCors();

  // Static assets (uploaded images) served at /uploads/* — NOT under /api/v1.
  app.useStaticAssets(join(process.cwd(), 'uploads'), { prefix: '/uploads' });

  // Public invoice URLs and the client-portal pages live OUTSIDE /api/v1 so the
  // links in emails / browser bars stay clean and unversioned.
  app.setGlobalPrefix('api/v1', {
    exclude: [
      { path: 'public/(.*)', method: RequestMethod.ALL },
      { path: 'portal', method: RequestMethod.ALL },
      { path: 'portal/(.*)', method: RequestMethod.ALL },
    ],
  });

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );

  const port = process.env.PORT || 3000;
  await app.listen(port);
  console.log(`🚀 Trixma backend running on http://localhost:${port}/api/v1`);
}
bootstrap();
