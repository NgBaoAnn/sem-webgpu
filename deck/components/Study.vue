<script setup>
import data from '../metrics.json'
defineProps({gpu:Boolean})
const fmt = n => n.toFixed(2).replace('.',',')
</script>
<template>
  <div class="study">
    <div class="entry keys"><span>{{gpu?'GPU trong Chrome':'Cách nạp mô hình'}}</span><span>Chờ token đầu (ms)</span><span v-if="gpu">Token/giây</span></div>
    <div class="entry" v-for="(v,i) in gpu?data.gpu:data.trial" :key="i">
      <span>{{(gpu?['Intel mặc định','NVIDIA RTX 3050 Ti']:['Nạp cả hai cùng lúc','Nạp từng bên'])[i]}}</span>
      <b v-if="gpu">{{fmt(v.ttft_ms.median)}}</b><b v-else>{{fmt(v.min)}}–{{fmt(v.max)}}</b>
      <b v-if="gpu">{{fmt(v.tokens_s.median)}}</b>
    </div>
  </div>
</template>
