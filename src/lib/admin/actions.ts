'use server';

import { revalidatePath } from 'next/cache';
import { getAdminDashboard, type AdminDashboard } from './dashboard';
import { adminFailure, type AdminActionResult } from './errors';
import {
  createByokModel,
  deleteByokModel,
  listAiTaskConfigs,
  listByokModels,
  updateAiTaskConfig,
  updateByokModel,
} from './ai-config';
import {
  createBadge,
  createDomain,
  createInterest,
  createMissionTemplate,
  createPlan,
  listBadges,
  listDomains,
  listInterests,
  listMissionTemplates,
  listPlans,
  updateBadge,
  updateDomain,
  updateInterest,
  updateMissionTemplate,
  updatePlan,
} from './catalog';
import {
  attachManuscript,
  createOriginal,
  listAdminOriginals,
  setOriginalPublished,
  updateOriginal,
  updateOriginalModule,
} from './originals';
import { listFailedUnbooks } from './failed-unbooks';
import { listTakedownRequests, resolveTakedown } from './takedown';
import {
  getAdminUser,
  grantTemporaryPlan,
  searchUsers,
  setUserDisabled,
} from './users';

/**
 * Thin wrappers for the admin panel. Each service already calls `requireAdmin()`
 * and validates its input with Zod; the actor identity always comes from the
 * session there. Nothing here accepts an actor id from the client: any such key
 * is stripped before the call so it can never leak into a write.
 */
const ACTOR_KEYS = new Set(['actorId', 'actor_id', 'adminId', 'admin_id', 'actor']);

function sanitize(input: unknown): unknown {
  if (!input || typeof input !== 'object' || Array.isArray(input)) return input;
  const clean: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(input)) {
    if (!ACTOR_KEYS.has(key)) clean[key] = value;
  }
  return clean;
}

async function read<T>(run: () => Promise<T>): Promise<AdminActionResult<T>> {
  try {
    return { ok: true, data: await run() };
  } catch (error) {
    return adminFailure(error);
  }
}

async function write<T>(run: () => Promise<T>, paths: string[]): Promise<AdminActionResult<T>> {
  try {
    const data = await run();
    for (const path of paths) revalidatePath(path);
    return { ok: true, data };
  } catch (error) {
    return adminFailure(error);
  }
}

function detailPath(base: string, input: unknown, key = 'userId'): string | null {
  if (!input || typeof input !== 'object') return null;
  const value = (input as Record<string, unknown>)[key];
  return typeof value === 'string' ? `${base}/${value}` : null;
}

/* Dashboard */
export async function fetchAdminDashboard(): Promise<AdminActionResult<AdminDashboard>> {
  return read(() => getAdminDashboard());
}

/* Users */
export async function searchAdminUsers(input: unknown) {
  return read(() => searchUsers(sanitize(input)));
}

export async function getAdminUserDetail(id: unknown) {
  return read(() => getAdminUser(id));
}

export async function grantAdminTemporaryPlan(input: unknown) {
  const paths = ['/admin/pengguna'];
  const detail = detailPath('/admin/pengguna', input);
  if (detail) paths.push(detail);
  return write(() => grantTemporaryPlan(sanitize(input)), paths);
}

export async function setAdminUserDisabled(input: unknown) {
  const paths = ['/admin/pengguna'];
  const detail = detailPath('/admin/pengguna', input);
  if (detail) paths.push(detail);
  return write(() => setUserDisabled(sanitize(input)), paths);
}

/* AI configuration */
export async function fetchAiTaskConfigs() {
  return read(() => listAiTaskConfigs());
}

export async function saveAiTaskConfig(input: unknown) {
  return write(() => updateAiTaskConfig(sanitize(input)), ['/admin/model-ai']);
}

export async function fetchByokModels() {
  return read(() => listByokModels());
}

export async function addByokModel(input: unknown) {
  return write(() => createByokModel(sanitize(input)), ['/admin/model-ai']);
}

export async function editByokModel(input: unknown) {
  return write(() => updateByokModel(sanitize(input)), ['/admin/model-ai']);
}

export async function removeByokModel(input: unknown) {
  return write(() => deleteByokModel(sanitize(input)), ['/admin/model-ai']);
}

/* Catalog */
export async function fetchInterests() {
  return read(() => listInterests());
}

export async function addInterest(input: unknown) {
  return write(() => createInterest(sanitize(input)), ['/admin/katalog']);
}

export async function editInterest(input: unknown) {
  return write(() => updateInterest(sanitize(input)), ['/admin/katalog']);
}

export async function fetchDomains() {
  return read(() => listDomains());
}

export async function addDomain(input: unknown) {
  return write(() => createDomain(sanitize(input)), ['/admin/katalog']);
}

export async function editDomain(input: unknown) {
  return write(() => updateDomain(sanitize(input)), ['/admin/katalog']);
}

export async function fetchBadges() {
  return read(() => listBadges());
}

export async function addBadge(input: unknown) {
  return write(() => createBadge(sanitize(input)), ['/admin/katalog']);
}

export async function editBadge(input: unknown) {
  return write(() => updateBadge(sanitize(input)), ['/admin/katalog']);
}

export async function fetchMissionTemplates() {
  return read(() => listMissionTemplates());
}

export async function addMissionTemplate(input: unknown) {
  return write(() => createMissionTemplate(sanitize(input)), ['/admin/katalog']);
}

export async function editMissionTemplate(input: unknown) {
  return write(() => updateMissionTemplate(sanitize(input)), ['/admin/katalog']);
}

export async function fetchPlans() {
  return read(() => listPlans());
}

export async function addPlan(input: unknown) {
  return write(() => createPlan(sanitize(input)), ['/admin/katalog']);
}

export async function editPlan(input: unknown) {
  return write(() => updatePlan(sanitize(input)), ['/admin/katalog']);
}

/* Originals */
export async function fetchAdminOriginals() {
  return read(() => listAdminOriginals());
}

export async function createAdminOriginal(input: unknown) {
  return write(() => createOriginal(sanitize(input)), ['/admin/originals']);
}

export async function saveOriginalMetadata(input: unknown) {
  const paths = ['/admin/originals'];
  const detail = detailPath('/admin/originals', input, 'id');
  if (detail) paths.push(detail);
  return write(() => updateOriginal(sanitize(input)), paths);
}

export async function attachOriginalManuscript(input: unknown) {
  const paths = ['/admin/originals'];
  const detail = detailPath('/admin/originals', input, 'originalId');
  if (detail) paths.push(detail);
  return write(() => attachManuscript(sanitize(input)), paths);
}

export async function saveOriginalModule(input: unknown) {
  return write(() => updateOriginalModule(sanitize(input)), ['/admin/originals']);
}

export async function publishOriginal(input: unknown) {
  const paths = ['/admin/originals'];
  const detail = detailPath('/admin/originals', input, 'originalId');
  if (detail) paths.push(detail);
  return write(() => setOriginalPublished(sanitize(input)), paths);
}

/* Takedowns */
export async function fetchTakedownRequests(input: unknown) {
  return read(() => listTakedownRequests(sanitize(input)));
}

export async function resolveTakedownRequest(input: unknown) {
  return write(() => resolveTakedown(sanitize(input)), ['/admin/laporan']);
}

/* Failed Unbooks */
export async function fetchFailedUnbooks(input: unknown) {
  return read(() => listFailedUnbooks(sanitize(input)));
}
