<script>
  let count = 0;
  const big = count > 10 && count < 20;
</script>
<button on:click={() => count > 1 && go()} disabled={count > 5}>
  {count}
</button>
