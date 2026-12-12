"""A small matplotlib Sankey/flow helper for notebook teaching diagrams.

Stages are lists of ``(node_id, label, value)``.  Flows are
``(stage_index, source_id, target_id, value)`` where ``stage_index`` is the
stage the flow leaves.  The helper returns per-stage totals so tests can check
conservation or deliberate mass shrinkage.
"""

from __future__ import annotations

from dataclasses import dataclass

import matplotlib.pyplot as plt
from matplotlib.patches import FancyBboxPatch, PathPatch
from matplotlib.path import Path

from .theme import MUTED, PALETTE, TEXT


@dataclass
class SankeyResult:
    stage_totals: list[float]
    flow_totals: list[float]


def _node_positions(nodes, total_height=1.0, gap=0.055):
    total = sum(value for _, _, value in nodes)
    if total <= 0:
        return {}, total
    usable = total_height - gap * (len(nodes) - 1)
    positions = {}
    y = 1.0
    for node_id, _, value in nodes:
        height = usable * value / total
        positions[node_id] = (y - height, y)
        y -= height + gap
    return positions, total


def draw_sankey(
    ax,
    stages,
    flows,
    *,
    colors: tuple[str, ...] = PALETTE,
    node_width: float = 0.11,
    label_every: bool = True,
    value_format: str = "{:.2f}",
    node_colors: dict[tuple[int, str], str] | None = None,
) -> SankeyResult:
    ax.set_axis_off()
    ax.set_xlim(-0.08, 1.08)
    ax.set_ylim(-0.03, 1.05)
    stage_x = (
        [index / (len(stages) - 1) for index in range(len(stages))]
        if len(stages) > 1
        else [0.5]
    )
    positions = []
    totals = []
    node_color = {}
    for stage_index, stage in enumerate(stages):
        pos, total = _node_positions(stage)
        positions.append(pos)
        totals.append(total)
        for node_index, (node_id, label, value) in enumerate(stage):
            node_color[(stage_index, node_id)] = (
                node_colors[(stage_index, node_id)]
                if node_colors and (stage_index, node_id) in node_colors
                else colors[(node_index + stage_index) % len(colors)]
            )
            low, high = pos[node_id]
            x = stage_x[stage_index]
            box = FancyBboxPatch(
                (x - node_width / 2, low),
                node_width,
                max(0.005, high - low),
                boxstyle="round,pad=0.002,rounding_size=0.006",
                linewidth=0,
                facecolor=node_color[(stage_index, node_id)],
                alpha=0.92,
            )
            ax.add_patch(box)
            if label_every:
                ax.text(
                    x + (0.018 if x < 0.5 else -0.018 if x > 0.5 else 0.0),
                    (low + high) / 2,
                    f"{label}\n{value_format.format(value)}",
                    ha="left" if x < 0.5 else "right" if x > 0.5 else "center",
                    va="center",
                    color=TEXT,
                    fontsize=8.5,
                )

    source_used: dict[tuple[int, str], float] = {}
    target_used: dict[tuple[int, str], float] = {}
    flow_totals = []
    for stage_index, source, target, value in flows:
        if value <= 0:
            continue
        src_low, src_high = positions[stage_index][source]
        dst_low, dst_high = positions[stage_index + 1][target]
        src_total = sum(
            flow[3] for flow in flows if flow[0] == stage_index and flow[1] == source
        )
        dst_total = sum(
            flow[3] for flow in flows if flow[0] == stage_index and flow[2] == target
        )
        src_before = source_used.get((stage_index, source), 0.0)
        dst_before = target_used.get((stage_index, target), 0.0)
        s0 = src_high - (src_before / src_total) * (src_high - src_low)
        s1 = s0 - (value / src_total) * (src_high - src_low)
        d0 = dst_high - (dst_before / dst_total) * (dst_high - dst_low)
        d1 = d0 - (value / dst_total) * (dst_high - dst_low)
        source_used[(stage_index, source)] = src_before + value
        target_used[(stage_index, target)] = dst_before + value
        x0 = stage_x[stage_index] + node_width / 2
        x1 = stage_x[stage_index + 1] - node_width / 2
        mid = (x0 + x1) / 2
        vertices = [
            (x0, s0),
            (mid, s0),
            (mid, d0),
            (x1, d0),
            (x1, d1),
            (mid, d1),
            (mid, s1),
            (x0, s1),
            (x0, s0),
        ]
        codes = [
            Path.MOVETO,
            Path.CURVE4,
            Path.CURVE4,
            Path.CURVE4,
            Path.LINETO,
            Path.CURVE4,
            Path.CURVE4,
            Path.CURVE4,
            Path.CLOSEPOLY,
        ]
        color = node_color.get((stage_index + 1, target), colors[0])
        ax.add_patch(
            PathPatch(Path(vertices, codes), facecolor=color, edgecolor="none", alpha=0.36)
        )
        flow_totals.append(value)
    ax.set_title(
        "Flow widths are probability or weight mass; stages need not conserve",
        color=MUTED,
        fontsize=9,
    )
    return SankeyResult(totals, flow_totals)


def bucket_stage(values: dict[str, float], title_prefix: str = "") -> list[tuple[str, str, float]]:
    ordered = [("value", "Value"), ("medium", "Medium"), ("draw", "Draw"), ("air", "Air")]
    return [
        (key, f"{title_prefix}{label}", values.get(key, 0.0))
        for key, label in ordered
        if values.get(key, 0.0) > 0
    ]
