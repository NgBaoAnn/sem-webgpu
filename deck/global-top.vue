<script setup>
import {computed} from 'vue'
import {useNav} from '@slidev/client'
const {currentPage} = useNav()
const part = computed(()=>currentPage.value<=3?1:currentPage.value<=5?2:3)
</script>
<template>
<header class="byline" :class="{bright:[1,4,6].includes(currentPage)}">
  <span>Phần 0{{part}}　 {{['Cách đo','Demo WebGPU','Kết quả'][part-1]}}</span>
  <strong>{{['Nhật Đạt','Bảo An','Gia An'][part-1]}}</strong>
</header>
</template>
