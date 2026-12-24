<script setup lang="ts">
import { ref, watch } from 'vue';
import { invoke, isTauri } from '@tauri-apps/api/core';
import type { VisibleDemoState } from '../../../packages/trpg-core/src/demo';

const props = defineProps<{ connected: boolean }>();
const storageKey = 'trpg-demo-session-v1';
const name = ref('调查员');
const skill = ref(60);
const sessionId = ref(localStorage.getItem(storageKey) ?? '');
const state = ref<VisibleDemoState | null>(null);
const busy = ref(false);
const needsSync = ref(false);
const message = ref('');
const error = ref('');
let autoRestoreTried = false;

async function request<T>(operation: 'create' | 'load' | 'action', id?: string, payload?: unknown): Promise<T> {
  if (isTauri() && !import.meta.env.DEV) return invoke<T>('demo_request', { operation, sessionId: id ?? null, payload: payload ?? null });
  const url = operation === 'create' ? '/demo/sessions' : `/demo/sessions/${encodeURIComponent(id ?? '')}${operation === 'action' ? '/actions' : ''}`;
  const res = await fetch(`http://127.0.0.1:3000${url}`, { method: operation === 'load' ? 'GET' : 'POST', headers: operation === 'load' ? {} : { 'Content-Type': 'application/json' }, body: operation === 'load' ? undefined : JSON.stringify(payload), signal: AbortSignal.timeout(5000) });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || '主机请求失败');
  return data as T;
}
function errorText(cause: unknown): string { return cause instanceof Error ? cause.message : String(cause); }
async function create() {
  if (busy.value || !props.connected) return;
  busy.value = true; error.value = '';
  try {
    const result = await request<{ sessionId: string; state: VisibleDemoState }>('create', undefined, { character: { name: name.value, investigation: Number(skill.value) } });
    sessionId.value = result.sessionId; state.value = result.state; message.value = '冒险开始了。';
    try { localStorage.setItem(storageKey, result.sessionId); } catch { error.value = '无法在本机记录存档入口，重新打开应用后可能无法自动恢复。'; }
  } catch (cause) { error.value = errorText(cause); }
  finally { busy.value = false; }
}
async function restore() {
  if (busy.value || !sessionId.value || !props.connected) return;
  busy.value = true; error.value = '';
  try { state.value = (await request<{ state: VisibleDemoState }>('load', sessionId.value)).state; needsSync.value = false; }
  catch (cause) { error.value = `无法读取存档：${errorText(cause)}`; needsSync.value = true; }
  finally { busy.value = false; }
}
async function act(type: 'move' | 'investigate' | 'talk', targetId: string) {
  if (busy.value || needsSync.value || !state.value || !props.connected) return;
  busy.value = true; error.value = '';
  const body = { requestId: crypto.randomUUID(), expectedVersion: state.value.version, action: { type, targetId } };
  try {
    const result = await request<{ state: VisibleDemoState; message: string; roll?: number; target?: number }>('action', sessionId.value, body);
    state.value = result.state;
    message.value = result.roll === undefined ? result.message : `${result.message}（掷出 ${result.roll} / 目标 ${result.target}）`;
  } catch (cause) { error.value = `${errorText(cause)}。请先同步存档，再继续行动。`; needsSync.value = true; }
  finally { busy.value = false; }
}
watch(() => props.connected, connected => { if (connected && sessionId.value && !state.value && !autoRestoreTried) { autoRestoreTried = true; void restore(); } }, { immediate: true });
</script>
<template>
  <section class="demo-panel" aria-labelledby="demo-title">
    <div class="eyebrow">SOLO PREVIEW</div>
    <h2 id="demo-title">雨夜旧宅 <small>单机演示</small></h2>
    <p class="demo-intro">创建一位调查员，探索门厅和书房。结果由主机掷骰并自动保存。</p>
    <p v-if="error" class="demo-error" role="alert">{{ error }}</p>
    <div v-if="!state && !sessionId" class="demo-create">
      <label>角色名称 <input v-model="name" maxlength="40" autocomplete="off"></label>
      <label>调查技能 <input v-model.number="skill" type="number" min="1" max="99"></label>
      <button :disabled="busy || !connected" @click="create">创建角色并开始</button>
    </div>
    <div v-else-if="!state"><p>发现本机存档入口。</p><button :disabled="busy || !connected" @click="restore">读取存档</button></div>
    <div v-else>
      <div class="demo-scene"><span>当前场景 · {{ state.scene.name }}</span><p>{{ state.scene.description }}</p><small>{{ state.character.name }} · 调查 {{ state.character.investigation }} · 进度 {{ state.version }}</small></div>
      <p v-if="message" class="demo-message" aria-live="polite">{{ message }}</p>
      <div class="demo-actions">
        <button v-for="npc in state.scene.npcs" :key="npc.id" :disabled="busy || needsSync || !connected" @click="act('talk', npc.id)">与{{ npc.name }}交谈</button>
        <button v-for="object in state.scene.objects" :key="object.id" :disabled="busy || needsSync || !connected" @click="act('investigate', object.id)">调查{{ object.name }}</button>
        <button v-for="exit in state.scene.exits" :key="exit.id" :disabled="busy || needsSync || !connected" @click="act('move', exit.id)">前往{{ exit.name }}</button>
        <button v-if="needsSync" :disabled="busy || !connected" @click="restore">同步存档</button>
      </div>
      <div v-if="state.clues.length" class="demo-clues"><strong>已发现的线索</strong><p v-for="clue in state.clues" :key="clue.id">{{ clue.text }}</p></div>
    </div>
  </section>
</template>
