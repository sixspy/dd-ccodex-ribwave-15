# 江岸发射台（RibWave）

**所属领域**：系统与存储  
**子方向**：畸形字节流 · RDS/UECP 广播分组块

值机登录后，在 RDS 组投喂里推进四块分组，到分组预览核对校验，再看正式播出册、废组匣和发射功率板。

## 一键起

```bash
docker compose up -d --build
```

浏览器打开 http://127.0.0.1:15225  
工号 `rib01`，口令 `rib01`

台面六页：登录、RDS组投喂、分组预览、正式播出册、废组匣、发射功率板。

本机不打包镜像时：

```bash
pip install -r requirements.txt
set PYTHONPATH=backend
uvicorn ribwave.app:app --host 127.0.0.1 --port 15211
```

库文件默认在 `data/ribwave.sqlite`。容器里用 `RIBWAVE_DB=/data/ribwave.sqlite`。

## 接口

- `POST /api/studio/login` 工号和口令
- `GET /api/studio/me`
- `GET /api/studio/reels`
- `POST /api/studio/push` 带号、十六进制、备注
- `POST /api/studio/decode`
- `GET /api/studio/on-air`
- `GET /api/studio/scrap`
- `GET /api/studio/scrap/board` 废组匣看板：清零灯、待清/留痕计数、两册串混体检
- `POST /api/studio/scrap/clear` 盖戳清匣留痕；串混存在时 409 硬拒，灯保持红
- `GET /api/studio/power`

## 切口 15：废组匣混读禁假绿清零

控制标志字节（B 块 bit11 版本位）错乱的串界分组走甲路径硬拒：

- 无状态守卫（`domain/waste_mix.py`）坐实回声对不上、校验偏移错位；
- 串流守卫（`domain/stream_guard.py`）按库隔离，用同 PI 的 0A 轮发轨迹
  识别「块 C 恰好撞 PI 回声」这类单帧不可辨的串界；
- 串界帧只进废组匣（`FLAG_GARBLE`），正式播出册零增混入，推进用例另有兜底断言；
- 清匣只盖 `cleared_at` 留痕、不碰播出槽，进程锁加同事务复核串行化并发验收，
  待清票与播出槽串混时整笔 409、清零灯保持熄灭。
