# Tectonic

Tectonic (also called Suguru) is a grid cut into regions: a region of `n` cells holds the values 1 to `n` once, and two cells that touch, by a side or by a corner, never hold the same value. The demo below is played with `Tectonic`; the [API](./api) describes the class, the generator and the solver.

<script setup>
import Tectonic from "./Tectonic.vue"
</script>

<ClientOnly>
  <Tectonic />
</ClientOnly>
