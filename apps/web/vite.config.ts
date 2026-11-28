import path from "node:path";
import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

// 本番では apps/server の Worker が dist/ を ASSETS バインディング経由で配信するため、
// フロントと API は同一オリジンになる。dev でも同じ条件を再現するために
// /api と /auth を wrangler dev (:8787) へプロキシする。
// これで CORS 設定も VITE_API_URL も不要になり、認証 Cookie がそのまま通る。
const WORKER_ORIGIN = "http://localhost:8787";

// changeOrigin: true が必須。
// false のままだと Host が localhost:3000 のまま転送され、wrangler dev が
// 「ローカル宛ではない」と判断して wrangler.jsonc の routes (custom_domain) に
// マッピングし、リクエストURLのホストを本番ドメインに書き換えてしまう。
// すると better-auth の origin チェックが http://hosei-link.koki-tominaga.cc を
// 見て trustedOrigins (= BASE_URL) と一致せず 403 INVALID_ORIGIN になる。
// 変わるのは上流へ送る Host だけで、ブラウザから見たオリジンは localhost:3000 の
// ままなので Cookie には影響しない。
const proxyToWorker = { target: WORKER_ORIGIN, changeOrigin: true };

// Cloudflare Web Analytics のサイトトークン。
// ダッシュボードの Analytics & Logs > Web Analytics でサイト
// (hosei-link.codemates.org) を追加すると表示される JS スニペットの "token" の値。
// ページの HTML にそのまま出る公開値なので秘密ではなく、ここに直書きしてよい。
// 空文字のあいだはビーコンを差し込まない。
const CF_WEB_ANALYTICS_TOKEN = "46d5914a66374b74a91a24ae945feff8";

// 本番ビルドのときだけ index.html にビーコンを差し込む。
// dev (localhost) のアクセスを計測に混ぜないため apply: "build" にしている。
// Cookie を使わないので同意バナーは不要。
function cloudflareWebAnalytics(token: string): Plugin {
  return {
    name: "cloudflare-web-analytics",
    apply: "build",
    transformIndexHtml() {
      if (!token) return;
      return [
        {
          tag: "script",
          attrs: {
            defer: true,
            src: "https://static.cloudflareinsights.com/beacon.min.js",
            "data-cf-beacon": JSON.stringify({ token }),
          },
          injectTo: "body",
        },
      ];
    },
  };
}

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    cloudflareWebAnalytics(CF_WEB_ANALYTICS_TOKEN),
  ],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
  server: {
    port: 3000,
    proxy: {
      "/api": proxyToWorker,
      "/auth": proxyToWorker,
    },
  },
});
