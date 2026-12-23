// Tác dụng: Kiểm thử API admin cây kỹ năng.
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import mongoose from 'mongoose';
import { MongoMemoryReplSet } from 'mongodb-memory-server';
import request from 'supertest';

vi.hoisted(() => {
  process.env.NODE_ENV = 'test';
  process.env.JWT_ACCESS_SECRET = 'skillnode_access_secret_key_at_least_32_characters_123';
  process.env.JWT_REFRESH_SECRET = 'skillnode_refresh_secret_key_at_least_32_characters_456';
  process.env.JWT_ACCESS_EXPIRES_IN = '15m';
  process.env.JWT_REFRESH_EXPIRES_IN = '7d';
  process.env.BCRYPT_SALT_ROUNDS = '10';
});

import app from '../../src/app';
import SkillNode from '../../src/models/skill-node.model';
import { createUserFixture, UserFixture } from '../helpers/factories';

let mongo: MongoMemoryReplSet;
let admin: UserFixture;
let candidate: UserFixture;

const bearer = (fixture: UserFixture) => ({ Authorization: `Bearer ${fixture.accessToken}` });

beforeAll(async () => {
  mongo = await MongoMemoryReplSet.create({ replSet: { count: 1 } });
  await mongoose.connect(mongo.getUri('skill_node_admin'));
});

afterAll(async () => {
  await mongoose.disconnect();
  await mongo.stop();
});

beforeEach(async () => {
  await Promise.all([SkillNode.deleteMany({})]);
  [admin, candidate] = await Promise.all([
    createUserFixture({ role: 'ADMIN' }),
    createUserFixture(),
  ]);
});

describe('Admin SkillNode taxonomy API (P0-12)', () => {
  it('requires authentication and admin role for every route', async () => {
    const node = await SkillNode.create({
      code: 'REACTX',
      name: { en: 'ReactX', vi: 'ReactX' },
      kind: 'FRAMEWORK',
      aliases: ['reactx'],
      status: 'ACTIVE',
    });

    const unauth = await request(app).get('/api/v1/admin/skill-nodes').expect(401);
    expect(unauth.body.code).toBe('AUTH_UNAUTHORIZED');

    const forbiddenList = await request(app)
      .get('/api/v1/admin/skill-nodes')
      .set(bearer(candidate))
      .expect(403);
    expect(forbiddenList.body.code).toBe('AUTH_FORBIDDEN');

    const forbiddenUpdate = await request(app)
      .put(`/api/v1/admin/skill-nodes/${node._id}`)
      .set(bearer(candidate))
      .send({ aliases: ['reactx', 'react-x'] })
      .expect(403);
    expect(forbiddenUpdate.body.code).toBe('AUTH_FORBIDDEN');
  });

  it('lists skill nodes with status/kind/search filters for an admin', async () => {
    await SkillNode.create([
      { code: 'REACTX', name: { en: 'ReactX', vi: 'ReactX' }, kind: 'FRAMEWORK', aliases: ['reactx'], status: 'ACTIVE' },
      { code: 'PROPOSED_ZOD', name: { en: 'zod', vi: 'zod' }, kind: 'CONCEPT', aliases: ['zod'], status: 'PENDING_REVIEW', proposedCount: 3 },
    ]);

    const pendingOnly = await request(app)
      .get('/api/v1/admin/skill-nodes?status=PENDING_REVIEW')
      .set(bearer(admin))
      .expect(200);
    expect(pendingOnly.body.data.skillNodes).toHaveLength(1);
    expect(pendingOnly.body.data.skillNodes[0].code).toBe('PROPOSED_ZOD');

    const searchHit = await request(app)
      .get('/api/v1/admin/skill-nodes?search=react')
      .set(bearer(admin))
      .expect(200);
    expect(searchHit.body.data.skillNodes.map((n: any) => n.code)).toEqual(['REACTX']);
  });

  it('lets an admin edit aliases, normalizing and deduplicating them', async () => {
    const node = await SkillNode.create({
      code: 'REACTX',
      name: { en: 'ReactX', vi: 'ReactX' },
      kind: 'FRAMEWORK',
      aliases: ['reactx'],
      status: 'ACTIVE',
    });

    const updated = await request(app)
      .put(`/api/v1/admin/skill-nodes/${node._id}`)
      .set(bearer(admin))
      .send({ aliases: ['ReactX', 'React X', 'reactx'] })
      .expect(200);

    expect(updated.body.data.aliases.sort()).toEqual(['react x', 'reactx']);
  });

  it('approves a PENDING_REVIEW node into ACTIVE and stamps the reviewer', async () => {
    const node = await SkillNode.create({
      code: 'PROPOSED_ZOD',
      name: { en: 'zod', vi: 'zod' },
      kind: 'CONCEPT',
      aliases: ['zod'],
      status: 'PENDING_REVIEW',
      proposedCount: 3,
    });

    const approved = await request(app)
      .post(`/api/v1/admin/skill-nodes/${node._id}/approve`)
      .set(bearer(admin))
      .expect(200);

    expect(approved.body.data.status).toBe('ACTIVE');
    expect(approved.body.data.reviewedBy).toBe(admin.user._id.toString());

    const second = await request(app)
      .post(`/api/v1/admin/skill-nodes/${node._id}/approve`)
      .set(bearer(admin))
      .expect(400);
    expect(second.body.code).toBe('TAXONOMY_NOT_PENDING');
  });

  it('SKILL-1: từ chối kỹ năng cha tạo vòng (tự trỏ, trỏ xuống con cháu) hoặc không tồn tại; cha hợp lệ thì lưu', async () => {
    const [root, mid, leaf] = await SkillNode.create([
      { code: 'ROOTX', name: { en: 'Root', vi: 'Root' }, kind: 'LANGUAGE', aliases: ['rootx'], status: 'ACTIVE' },
      { code: 'MIDX', name: { en: 'Mid', vi: 'Mid' }, kind: 'FRAMEWORK', aliases: ['midx'], status: 'ACTIVE' },
      { code: 'LEAFX', name: { en: 'Leaf', vi: 'Leaf' }, kind: 'LIBRARY', aliases: ['leafx'], status: 'ACTIVE' },
    ]);
    await SkillNode.updateOne({ _id: mid._id }, { parentId: root._id });
    await SkillNode.updateOne({ _id: leaf._id }, { parentId: mid._id });
    const put = (id: unknown, body: object) =>
      request(app).put(`/api/v1/admin/skill-nodes/${id}`).set(bearer(admin)).send(body);

    const self = await put(root._id, { parentId: String(root._id) }).expect(400);
    expect(self.body.code).toBe('TAXONOMY_PARENT_CYCLE');

    // root → leaf trong khi leaf → mid → root: tạo vòng ba nút.
    const loop = await put(root._id, { parentId: String(leaf._id) }).expect(400);
    expect(loop.body.code).toBe('TAXONOMY_PARENT_CYCLE');

    const missing = await put(root._id, { parentId: new mongoose.Types.ObjectId().toString() }).expect(400);
    expect(missing.body.code).toBe('TAXONOMY_PARENT_NOT_FOUND');

    expect((await SkillNode.findById(root._id).lean())?.parentId ?? null).toBeNull();

    // Đổi cha hợp lệ (leaf lên thẳng root) và bỏ cha (null) vẫn được.
    await put(leaf._id, { parentId: String(root._id) }).expect(200);
    expect(String((await SkillNode.findById(leaf._id).lean())?.parentId)).toBe(String(root._id));
    await put(leaf._id, { parentId: null }).expect(200);
    expect((await SkillNode.findById(leaf._id).lean())?.parentId ?? null).toBeNull();
  });

  it('rejects malformed ids and unknown skill nodes with canonical errors', async () => {
    const malformed = await request(app)
      .get('/api/v1/admin/skill-nodes/not-an-object-id')
      .set(bearer(admin))
      .expect(400);
    expect(malformed.body.code).toBe('VALIDATION_ERROR');

    const unknownId = new mongoose.Types.ObjectId().toString();
    const notFound = await request(app)
      .get(`/api/v1/admin/skill-nodes/${unknownId}`)
      .set(bearer(admin))
      .expect(404);
    expect(notFound.body.code).toBe('TAXONOMY_NOT_FOUND');
  });
});
