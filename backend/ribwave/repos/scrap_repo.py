"""废组堆。一条带轴只堆一张退票，原因正文把全部判语接在一起。

清匣走留痕而不是物理删除：``cleared_at`` 为空的票才是待清废组，
清匣时逐票盖上时间戳，正式播出槽一行都不碰。清匣前必须核对每一张
待清票对应的带轴没有进播出槽，防止值机一锅端掉在播记录。
"""

from __future__ import annotations

import threading

from ribwave.domain.models import ScrapTicket
from ribwave.repos.base import DeskConnection

# 进程内串行化清匣，杜绝双路混读视图并发验收时两边都点亮清零成功。
CLEAR_LOCK = threading.RLock()


class ScrapRepo:
    def pile(
        self,
        con: DeskConnection,
        reel_id: int,
        reason_code: str,
        reason_text: str,
        pi_hex: str,
        hex_body: str,
        piled_at: str,
    ) -> ScrapTicket:
        cur = con.execute(
            """
            INSERT INTO reject_pile(reel_id, reason_code, reason_text, pi_hex, hex_body, piled_at)
            VALUES (?,?,?,?,?,?)
            """,
            (int(reel_id), reason_code, reason_text, pi_hex, hex_body, piled_at),
        )
        row = con.one("SELECT * FROM reject_pile WHERE id = ?", (int(cur.lastrowid),))
        return ScrapTicket.from_mapping(row or {})

    def list_recent(self, con: DeskConnection, limit: int = 80) -> list[ScrapTicket]:
        rows = con.all(
            """
            SELECT p.*, r.reel_no AS reel_no
            FROM reject_pile p
            JOIN incoming_reels r ON r.id = p.reel_id
            WHERE p.cleared_at IS NULL
            ORDER BY p.piled_at DESC, p.id DESC
            LIMIT ?
            """,
            (int(limit),),
        )
        return [ScrapTicket.from_mapping(row) for row in rows]

    def list_cleared(self, con: DeskConnection, limit: int = 80) -> list[ScrapTicket]:
        rows = con.all(
            """
            SELECT p.*, r.reel_no AS reel_no
            FROM reject_pile p
            JOIN incoming_reels r ON r.id = p.reel_id
            WHERE p.cleared_at IS NOT NULL
            ORDER BY p.cleared_at DESC, p.id DESC
            LIMIT ?
            """,
            (int(limit),),
        )
        return [ScrapTicket.from_mapping(row) for row in rows]

    def pending_count(self, con: DeskConnection) -> int:
        row = con.one("SELECT COUNT(*) AS n FROM reject_pile WHERE cleared_at IS NULL")
        return int(row["n"]) if row else 0

    def pending_air_leaks(self, con: DeskConnection) -> list[dict]:
        """待清废票里同时占着播出槽的带轴——两册串混的硬证据。"""
        return con.all(
            """
            SELECT DISTINCT p.reel_id AS reel_id, r.reel_no AS reel_no,
                   p.pi_hex AS pi_hex, s.id AS slot_id
            FROM reject_pile p
            JOIN incoming_reels r ON r.id = p.reel_id
            JOIN on_air_slots s ON s.reel_id = p.reel_id
            WHERE p.cleared_at IS NULL
            ORDER BY p.reel_id
            """
        )

    def clear_pending(self, con: DeskConnection, cleared_at: str) -> int:
        cur = con.execute(
            "UPDATE reject_pile SET cleared_at = ? WHERE cleared_at IS NULL",
            (cleared_at,),
        )
        return int(cur.rowcount or 0)
