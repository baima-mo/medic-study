/// <reference types="@cloudflare/workers-types" />
import { json } from "../../server/http";

export const onRequestGet: PagesFunction = async () => json({ ok: true });
