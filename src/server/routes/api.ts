import { Hono } from 'hono';
import { daily } from './daily.ts';
import { live } from './live.ts';
import { friends } from './private.ts';
import { social } from './social.ts';

export const api = new Hono();

api.route('/', daily);
api.route('/', social);
api.route('/', live);
api.route('/', friends);
