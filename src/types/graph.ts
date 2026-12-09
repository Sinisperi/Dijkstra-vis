export interface City {
	id: string;
	name: string;
	x: number;
	y: number;
}


export interface Route {
	id: string;
	fromId: string;
	toId: string;
	weight: number; // basically how long the path is or maybe like some weather conditions or traffic idk
	directed?: boolean; // one way streets etc.
}


export interface CandidateEdge {
	routeId: string;
	fromId: string;
	toId: string;
	weight: number;
	proposedDistance: number;
	improved: boolean;
}


export interface DijkstraStep {
	stepIndex: number;
	description: string;
	currentId: string | null;
	visitedIds: string[];
	frontierIds: string[];
	activeEdge: CandidateEdge | null;
	distances: Record<string, number>;
	previous: Record<string, string | null>;
	shortestPathNodeIds: string[];
	shortestPathEdgeIds: string[];
	unreachable: boolean;

}
