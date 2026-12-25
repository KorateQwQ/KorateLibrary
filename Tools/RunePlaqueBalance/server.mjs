import { createServer } from 'node:http';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { mechanicNames, root } from './sync.mjs';

const assets = new Map([
  ['/', ['index.html', 'text/html']],
  ['/editor.css', ['editor.css', 'text/css']],
  ['/editor.mjs', ['editor.mjs', 'text/javascript']],
  ['/model.mjs', ['model.mjs', 'text/javascript']],
  ['/compare', ['compare.html', 'text/html']],
  ['/compare.css', ['compare.css', 'text/css']],
  ['/compare.mjs', ['compare.mjs', 'text/javascript']],
  ['/vanilla.mjs', ['vanilla.mjs', 'text/javascript']],
  ['/vanillaData.mjs', ['vanillaData.mjs', 'text/javascript']],
  ['/estimate.mjs', ['estimate.mjs', 'text/javascript']],
]);
// 与 MageBalance 使用同一组裸装节点。拒绝表达式和错位的数组，不能悄悄换用缓存数字。
export function stageDps(source) {
  const text = source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,'');
  const array = /\bfloat\s*\[\s*\]\s+stateDps\s*=\s*\[([^\]]*)\]\s*;/.exec(text);
  if (!array) throw new Error('KLDpsHelper.cs 中没有找到 stateDps 数组');
  const nodes = array[1].trim().replace(/,$/,'').split(',').map(s=>s.trim());
  if (nodes.length !== 19 || nodes.some(s=>!/^\d+(?:\.\d+)?f?$/i.test(s)))
    throw new Error('KL 裸装曲线需要 19 个数值节点，请检查阶段映射');
  const values = nodes.map(parseFloat);
  if (values.some(v=>!Number.isFinite(v) || v<=0)) throw new Error('KL 裸装节点必须是正数');
  return values;
}
const icons = new Map([['/plaque.png','无相'], ...Object.entries(mechanicNames).map(([key,name])=>[`/${key}.png`,name])]);

// 网页直接读取磁盘脚本，后台也要跟随规则更新。内容不变时复用同一个模块实例。
function loadRules() {
  const hash = createHash('sha256');
  for (const file of ['model.mjs','sync.mjs']) hash.update(readFileSync(new URL(file,import.meta.url)));
  return import('./sync.mjs?rules=' + hash.digest('hex'));
}

function state(dir,rules) {
  const project = rules.readProject(dir);
  return {data:project.data, environments:project.environments, revision:project.revision, needsSync:rules.changes(project).length > 0, comparePath:'/compare'};
}

export function editorServer(dir = root) {
  return createServer((req, res) => {
    const host = `127.0.0.1:${req.socket.localPort}`;
    res.setHeader('Cache-Control','no-store');
    res.setHeader('Content-Security-Policy', "default-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'");
    res.setHeader('X-Content-Type-Options','nosniff');
    function reply(status, body, mime = 'application/json') {
      res.writeHead(status, {'Content-Type':mime+'; charset=utf-8'});
      res.end(mime === 'application/json' ? JSON.stringify(body) : body);
    }
    async function respond() {
      if (req.headers.host !== host) return reply(403,{error:'请用本机地址访问。'});
      if (req.method === 'GET') {
        if (req.url === '/api/config') return reply(200,state(dir,await loadRules()));
        if (req.url === '/api/stages') return reply(200,stageDps(readFileSync(join(dir,'Utils/KLDpsHelper.cs'),'utf8')));
        if (req.url === '/api/info') return reply(200,{tool:'kl-rune-plaque-balance',root:dir});
        if (icons.has(req.url)) return reply(200,readFileSync(join(dir,`RoguelikeSystem/RunePlaques/Assets/${icons.get(req.url)}铭牌.png`)),'image/png');
        if (assets.has(req.url)) {
          const [file, mime] = assets.get(req.url);
          return reply(200, readFileSync(new URL(file,import.meta.url)), mime);
        }
      }
      if (req.method !== 'PUT' || req.url !== '/api/config') return reply(404,{error:'未找到该路径。'});
      if (req.headers.origin !== `http://${host}` || req.headers['content-type'] !== 'application/json')
        return reply(403,{error:'请从本地编辑器保存。'});
      const chunks = [];
      let size = 0;
      for await (const chunk of req) {
        size += chunk.length;
        if (size > 1024*1024) return reply(413,{error:'配置超过 1 MiB。'});
        chunks.push(chunk);
      }
      const {data,environments,revision} = JSON.parse(Buffer.concat(chunks).toString('utf8'));
      const rules = await loadRules();
      const error = rules.projectProblem({data,environments});
      if (error) return reply(422,{error});
      // 读取完整请求后再检查磁盘。以下同步操作之间不处理第二份保存请求。
      const current = rules.readProject(dir);
      if (revision !== current.revision) return reply(409,{error:'磁盘文件已被其他窗口修改，未覆盖。请先保留当前改动，再重新读取。'});
      const removed = (before,after) => before.some(old => !after.some(e=>e.id === old.id));
      const before=rules.mechanicGroups(current.environments), after=rules.mechanicGroups(environments);
      if (removed(current.data.effects,data.effects) || Object.keys(before).some(key=>removed(before[key],after[key])))
        return reply(422,{error:'已有 ID 不能删除、更换或移到其他池。暂时不抽取的词条请设为停用。'});
      rules.writeChanges(rules.changes(current,data,environments));
      reply(200,state(dir,rules));
    }
    // 把失败连同原始调用栈返回给本地页面，绝不把失败标成已保存。
    respond().then(undefined, error => {
      console.error(error);
      reply(500,{error:error.stack});
    });
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const port = Number(process.argv[2] ?? 8776);
  const server = editorServer();
  server.listen(port,'127.0.0.1',()=>console.log(`符文铭牌编辑器 http://127.0.0.1:${server.address().port}/`));
}
