import type { Graph, Vec3 } from "../graph/types";

const COMPASS = ["north", "north-east", "east", "south-east", "south", "south-west", "west", "north-west"];

/** Compass direction as the camera first shows the cave: north is away from the viewer. */
export function direction(from: Vec3, to: Vec3): string {
  const turn = Math.atan2(to[0] - from[0], from[2] - to[2]);
  return COMPASS[(Math.round(turn / (Math.PI / 4)) + 8) % 8];
}

export interface Exit {
  id: string;
  name: string;
  visited: boolean;
}

interface ExitView {
  graph: Graph;
  currentNodeId: string;
  revealedNodeIds: Set<string>;
  canTravelTo: (id: string) => boolean;
}

export function chamberName(graph: Graph, id: string): string {
  return graph.nodes.get(id)?.label ?? id;
}

/** Where the player can go right now. An unlit chamber is named only by direction, because its name would give it away. */
export function listExits({ graph, currentNodeId, revealedNodeIds, canTravelTo }: ExitView): Exit[] {
  const here = graph.nodes.get(currentNodeId)!.position;
  return graph
    .neighbors(currentNodeId)
    .filter((id) => canTravelTo(id))
    .map((id) => {
      const visited = revealedNodeIds.has(id);
      const way = direction(here, graph.nodes.get(id)!.position);
      return { id, visited, name: visited ? `${chamberName(graph, id)}, ${way}` : `Unlit passage, ${way}` };
    });
}
