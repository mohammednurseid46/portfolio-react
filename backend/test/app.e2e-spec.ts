import * as dotenv from 'dotenv';
dotenv.config({ path: '.env' });
process.env.DATABASE_URL = process.env.DATABASE_URL_TEST || process.env.DATABASE_URL;
delete process.env.SMTP_HOST;
delete process.env.SMTP_USER;
delete process.env.SMTP_PASSWORD;
delete process.env.NOTIFY_EMAIL;

import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../src/app.module';

describe('Portfolio API (e2e)', () => {
  let app: INestApplication;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleRef.createNestApplication();
    app.set('trust proxy', true);
    app.setGlobalPrefix('api');
    app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }));
    await app.init();
  });

  afterAll(() => app.close());

  it('returns seeded public content', async () => {
    const [projects, skills, services, profile] = await Promise.all([
      request(app.getHttpServer()).get('/api/projects').expect(200),
      request(app.getHttpServer()).get('/api/skills').expect(200),
      request(app.getHttpServer()).get('/api/services').expect(200),
      request(app.getHttpServer()).get('/api/profile').expect(200),
    ]);
    const [roles, stats] = await Promise.all([
      request(app.getHttpServer()).get('/api/roles').expect(200),
      request(app.getHttpServer()).get('/api/stats').expect(200),
    ]);
    expect(projects.body.length).toBeGreaterThan(0);
    expect(skills.body.length).toBeGreaterThan(0);
    expect(services.body.length).toBeGreaterThan(0);
    expect(profile.body.email).toBe('mohammednurseid46@gmail.com');
    expect(roles.body).toEqual(profile.body.roles);
    expect(stats.body).toEqual({
      projects: projects.body.length,
      skills: skills.body.length,
      services: services.body.length,
    });
  });

  it('publishes admin-created content immediately and reflects edits and deletes', async () => {
    const username = process.env.ADMIN_USERNAME || 'admin';
    const password = process.env.ADMIN_PASSWORD || '******';
    const login = await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ username, password })
      .expect(201);
    const authorization = `Bearer ${login.body.accessToken}`;
    const suffix = Date.now().toString();
    const created = [];

    try {
      const skill = await request(app.getHttpServer())
        .post('/api/skills')
        .set('Authorization', authorization)
        .send({ title: `E2E skill ${suffix}`, desc: 'Created by e2e test', icon: 'react', position: 0 })
        .expect(201);
      created.push(['skills', skill.body.id]);
      const duplicateSkill = await request(app.getHttpServer())
        .post('/api/skills')
        .set('Authorization', authorization)
        .send({ title: skill.body.title, desc: 'Duplicate title', icon: 'react', position: 0 })
        .expect(409);
      expect(duplicateSkill.body.message).toBe('A record with this title already exists.');
      const service = await request(app.getHttpServer())
        .post('/api/services')
        .set('Authorization', authorization)
        .send({ title: `E2E service ${suffix}`, desc: 'Created by e2e test', icon: 'globe', position: 0 })
        .expect(201);
      created.push(['services', service.body.id]);
      const project = await request(app.getHttpServer())
        .post('/api/projects')
        .set('Authorization', authorization)
        .send({
          title: `E2E project ${suffix}`,
          desc: 'Created by e2e test',
          tags: ['E2E'],
          category: 'Web',
          link: 'https://example.com/e2e',
          features: [],
          featured: false,
          position: 0,
        })
        .expect(201);
      created.push(['projects', project.body.id]);

      const items = [['skills', skill.body], ['services', service.body], ['projects', project.body]];
      for (const [resource, item] of items) {
        const response = await request(app.getHttpServer()).get(`/api/${resource}`).expect(200);
        expect(response.body).toContainEqual(expect.objectContaining({ id: item.id }));

        const updatedTitle = `Updated ${item.title}`;
        await request(app.getHttpServer())
          .patch(`/api/${resource}/${item.id}`)
          .set('Authorization', authorization)
          .send({ title: updatedTitle })
          .expect(200);
        const updated = await request(app.getHttpServer()).get(`/api/${resource}`).expect(200);
        expect(updated.body).toContainEqual(expect.objectContaining({ id: item.id, title: updatedTitle }));
      }

      for (const [resource, id] of created) {
        await request(app.getHttpServer())
          .delete(`/api/${resource}/${id}`)
          .set('Authorization', authorization)
          .expect(200);
        const response = await request(app.getHttpServer()).get(`/api/${resource}`).expect(200);
        expect(response.body).not.toContainEqual(expect.objectContaining({ id }));
      }
    } finally {
      await Promise.all(created.map(([resource, id]) => request(app.getHttpServer())
        .delete(`/api/${resource}/${id}`)
        .set('Authorization', authorization)));
    }
  });

  it('compacts remaining positions after deleting projects, skills, and services', async () => {
    const username = process.env.ADMIN_USERNAME || 'admin';
    const password = process.env.ADMIN_PASSWORD || '******';
    const login = await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ username, password })
      .expect(201);
    const authorization = `Bearer ${login.body.accessToken}`;
    const suffix = Date.now().toString();
    const resources = [
      {
        name: 'skills',
        payload: (title: string, position: number) => ({
          title, desc: 'Position compaction test', icon: 'react', position,
        }),
      },
      {
        name: 'services',
        payload: (title: string, position: number) => ({
          title, desc: 'Position compaction test', icon: 'globe', position,
        }),
      },
      {
        name: 'projects',
        payload: (title: string, position: number) => ({
          title,
          desc: 'Position compaction test',
          tags: ['E2E'],
          category: 'Web',
          link: 'https://example.com/position-test',
          features: [],
          featured: false,
          position,
        }),
      },
    ];
    const created: Array<[string, string]> = [];

    try {
      for (const resource of resources) {
        const before = await request(app.getHttpServer()).get(`/api/${resource.name}`).expect(200);
        const highestPosition = before.body.reduce(
          (highest: number, item: { position: number }) => Math.max(highest, item.position),
          -1,
        );
        const first = await request(app.getHttpServer())
          .post(`/api/${resource.name}`)
          .set('Authorization', authorization)
          .send(resource.payload(`Position first ${resource.name} ${suffix}`, highestPosition + 1))
          .expect(201);
        const firstEntry: [string, string] = [resource.name, first.body.id];
        created.push(firstEntry);
        const last = await request(app.getHttpServer())
          .post(`/api/${resource.name}`)
          .set('Authorization', authorization)
          .send(resource.payload(`Position last ${resource.name} ${suffix}`, highestPosition + 2))
          .expect(201);
        created.push([resource.name, last.body.id]);

        await request(app.getHttpServer())
          .delete(`/api/${resource.name}/${first.body.id}`)
          .set('Authorization', authorization)
          .expect(200);
        created.splice(created.indexOf(firstEntry), 1);

        const after = await request(app.getHttpServer()).get(`/api/${resource.name}`).expect(200);
        const remaining = after.body.find((item: { id: string }) => item.id === last.body.id);
        expect(after.body.map((item: { position: number }) => item.position)).toEqual(
          after.body.map((_: unknown, position: number) => position),
        );
        expect(remaining.position).toBe(after.body.length - 1);
      }
    } finally {
      await Promise.all(created.map(([resource, id]) => request(app.getHttpServer())
        .delete(`/api/${resource}/${id}`)
        .set('Authorization', authorization)));
    }
  });

  it('logs in and rejects a wrong password with a generic error', async () => {
    const username = process.env.ADMIN_USERNAME || 'admin';
    const password = process.env.ADMIN_PASSWORD || 'Moha1995';
    const login = await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ username, password })
      .expect(201);
    expect(login.body.accessToken).toEqual(expect.any(String));
    const wrong = await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ username, password: 'wrong-password' })
      .expect(401);
    expect(wrong.body.message).toBe('Invalid username or password');
  });

  it('protects admin routes and has no register endpoint', async () => {
    await request(app.getHttpServer()).get('/api/messages').expect(401);
    await request(app.getHttpServer()).post('/api/auth/register').expect(404);
  });

  it('validates contact messages and rate limits them', async () => {
    await request(app.getHttpServer()).post('/api/contact').send({ name: 'A', email: 'bad', message: 'short' }).expect(400);
    const payload = { name: 'Test Visitor', email: 'visitor@example.com', message: 'This is a valid contact message.' };
    for (let attempt = 0; attempt < 5; attempt += 1) {
      await request(app.getHttpServer()).post('/api/contact').set('X-Forwarded-For', '198.51.100.55').send(payload).expect(201);
    }
    await request(app.getHttpServer()).post('/api/contact').set('X-Forwarded-For', '198.51.100.55').send(payload).expect(429);
  });
});
