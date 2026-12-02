import { defineConfig } from "vitepress"
import { resolve } from "node:path"
import tailwindcss from "@tailwindcss/vite";

export default defineConfig({
	title: "PiGames",
	lang: "fr",
	vite: {
		plugins: [tailwindcss() as any],
		resolve: {
			alias: { pigames: resolve(import.meta.dirname, "../../src/index.ts") },
		},
	},
	themeConfig: {
		nav: [{ text: "Jeux", link: "/games/futoshiki/" }],
		sidebar: [
			{ text: "Jeux",
				items: [
					{ text: "Futoshiki", link: "/games/futoshiki/" },
					{ text: "Futoshiki - API", link: "/games/futoshiki/api" },
					{ text: "Hanji", link: "/games/hanji/" },
					{ text: "Takuzu", link: "/games/takuzu/" },
				]},
		],
	},
})
