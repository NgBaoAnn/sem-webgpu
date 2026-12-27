<script setup>
import metrics from '../metrics.json'
const props = defineProps({metric:String, unit:String, labels:{type:Array,default:()=>['API CUDA','WebGPU']}})
const values = metrics[props.metric]
const max = Math.max(...values.map(v=>v.median))
const fmt = n => n.toFixed(2).replace('.',',')
</script>
<template>
  <div class="plot">
    <div class="measure" v-for="(v,i) in values" :key="i">
      <span>{{ labels[i] }}</span>
      <div><div class="bar" :style="{width:100*v.median/max+'%'}"></div></div>
      <div class="reading">{{fmt(v.median)}} {{unit}}<small>{{fmt(v.min)}}–{{fmt(v.max)}}</small></div>
    </div>
  </div>
</template>
