<script setup lang="ts">
import { ref, onMounted, onUnmounted } from 'vue';
import { invoke, isTauri } from '@tauri-apps/api/core';
import DemoGame from './DemoGame.vue';
const status = ref('正在检查');
const detail = ref('正在连接本地主机服务…');
let timer: ReturnType<typeof setInterval> | undefined;
let checking = false;
async function check() {
  if (checking) return;
  checking = true;
  try {
    if (isTauri()) {
      const result = await invoke<{ status: string; detail: string }>('host_status');
      if (result.status !== 'development') {
        status.value = result.status === 'ready' ? '服务运行中' : result.status === 'starting' ? '正在启动' : '服务未连接';
        detail.value = result.detail;
        return;
      }
    }
    // Browser and Tauri development mode use the separately started host.
    const response = await fetch('http://127.0.0.1:3000/health', { signal: AbortSignal.timeout(3000) });
    if (!response.ok) throw new Error();
    const result = await response.json();
    if (result.status !== 'ok' || result.service !== 'trpg-host') throw new Error();
    status.value = '服务运行中'; detail.value = `开发主机服务 · v${result.version}`;
  } catch { status.value = '服务未连接'; detail.value = isTauri() ? '无法读取主机状态，请查看应用数据目录中的 host.log。' : '请先启动开发主机服务，再重新检查。'; }
  finally { checking = false; }
}
onMounted(() => { check(); timer = setInterval(check, 2000); });
onUnmounted(() => { clearInterval(timer); });
</script>
<template>
  <div class="shell"><aside><div class="brand"><span class="mark">✦</span><div>烛光<small>LOCAL TRPG</small></div></div><div class="side-label">旅程</div><div class="nav active">◈ <span>开始</span></div><div class="nav muted">▤ <span>世界管理</span><em>即将推出</em></div><div class="nav muted">◎ <span>AI 设置</span><em>即将推出</em></div><div class="side-bottom">为每一次相聚，<br>留一盏灯。</div></aside>
  <main><header><span>你的冒险，从这里开始</span><span class="version">EARLY BUILD · 0.1</span></header><section class="hero"><div class="eyebrow">A WORLD AWAITS <span>✧</span></div><h1>故事，等你开场。</h1><p>围坐一桌，掷下骰子。<br>在想象之中，发现属于你们的世界。</p><div class="hero-art">✧<span>✦</span>✧</div></section><div class="section-heading"><div><div class="eyebrow">YOUR ADVENTURE</div><h2>准备启程</h2></div><span>更多功能正在路上</span></div><div class="cards"><article><div class="card-icon">♜</div><h3>创建跑团</h3><p>成为主持人，邀请朋友走进你的故事。</p><span>开发中 ↗</span></article><article><div class="card-icon">⌁</div><h3>加入跑团</h3><p>连接房主，加入一场正在发生的冒险。</p><span>开发中 ↗</span></article></div><DemoGame :connected="status === '服务运行中'"/><div class="status"><div><span class="dot" :class="{ connected: status === '服务运行中' }"></span><strong>{{ status }}</strong><small>{{ detail }}</small></div><button @click="check">重新检查 ↻</button></div><footer>本地优先 · 由想象力驱动 <span>✦</span> 当前为架构验证版本</footer></main></div>
</template>
