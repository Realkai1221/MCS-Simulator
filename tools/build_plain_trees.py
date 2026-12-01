"""Fit the mapped trees on The Plain to the SP5005 vegetation survey."""
import argparse
import heapq
import json
import math
from pathlib import Path
import tempfile

import numpy as np
from shapely.geometry import Point

from build_cherwell_trees import (
    ROOT, SHA256, SOURCE, crown_ellipse, mapped_nodes, markers, polygon, smooth, sources, survey_grid,
)


def partition(height, surface, seeds):
    # Adjacent trees touch over several metres. Accumulated distance and changes
    # in canopy height split shared cells without giving a whole stand to its tallest tip.
    costs = np.full(height.shape, np.inf)
    labels = np.full(height.shape, -1, dtype=np.int32)
    queue = []
    for label, (r, c, _) in enumerate(seeds):
        heapq.heappush(queue, (0, label, r, c))
        costs[r,c], labels[r,c] = 0, label
    rows, cols = height.shape
    while queue:
        cost, label, r, c = heapq.heappop(queue)
        if cost > costs[r,c]:
            continue
        for dr,dc in ((-1,-1),(-1,0),(-1,1),(0,-1),(0,1),(1,-1),(1,0),(1,1)):
            rr, cc = r+dr, c+dc
            if not (0 <= rr < rows and 0 <= cc < cols) or height[rr,cc] < 2.5:
                continue
            step = math.hypot(dr,dc) + .55*abs(float(surface[rr,cc])-float(surface[r,c]))
            if cost+step < costs[rr,cc]:
                costs[rr,cc], labels[rr,cc] = cost+step, label
                heapq.heappush(queue, (cost+step, label, rr, cc))
    return labels


def build(cache):
    tile, projection = sources(cache, None)
    world = json.loads((ROOT / 'web/data/world.json').read_text())
    island = polygon(next(a['r'] for a in world['areas'] if a['id'] == 'w65239901'))
    xs, zs, height = survey_grid(tile, projection, island, world['origin'])
    surface = smooth(height)
    nodes = mapped_nodes(world['origin'])
    # Let adjacent street trees compete for overhanging cells outside the island.
    # Each island tree already has a mapped trunk, including the close pairs.
    island_margin = island.buffer(5.5)
    seeds = [(r,c,root) for r,c,root in markers(height,surface,xs,zs,nodes)
             if root is not None or not island_margin.covers(Point(xs[c],zs[r]))]
    labels = partition(height,surface,seeds)
    crowns, node_ids = [], []
    for label, (_, _, root) in enumerate(seeds):
        if root is None or not island.covers(Point(root)):
            continue
        rows, cols = np.where(labels == label)
        if rows.size < 10:
            continue
        heights = height[rows,cols]
        top = np.percentile(heights,97.5)
        canopy = heights >= max(2.5,.20*top)
        points = np.column_stack((xs[cols[canopy]],zs[rows[canopy]]))
        ellipse = crown_ellipse(points,heights[canopy],top)
        if ellipse is None:
            continue
        center, major, minor, angle = ellipse
        crowns.append([*root, round(float(top),1), round(float(major),1), round(float(minor),1),
                       round(angle,3), *(round(float(v),1) for v in center-root)])
        node_ids.append(nodes[root])
    expected = {p for p in nodes if island.covers(Point(p))}
    if {tuple(row[:2]) for row in crowns} != expected:
        raise ValueError('Check unresolved mapped tree crowns on The Plain before rebuilding')
    asset = {'source':SOURCE, 'sourceSHA256':SHA256, 'nodeIds':node_ids, 'crowns':crowns}
    out = ROOT / 'data/plain-tree-survey.json'
    out.write_text(json.dumps(asset,separators=(',',':'))+'\n')
    print(f'Wrote {len(crowns)} surveyed crowns to {out}')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--cache', type=Path, default=Path(tempfile.gettempdir()) / 'oxford-ea-sp50nw')
    build(parser.parse_args().cache.resolve())
