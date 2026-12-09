import type { CandidateEdge, City, DijkstraStep, Route } from '../types/graph';


interface NeighborEdge {
	toId: string;
	routeId: string;
	weight: number;
}



// create initial dict kinda thing where city has an array of all the outgoing routes

const buildAdjacencyList = (cities: City[], routes: Route[]): Record<string, NeighborEdge[]> => {
	// a  map of city: [ list of all the routes from  and to that city ]
	const adj: Record<string, NeighborEdge[]> = {};
	// initialize the map with every city and no routes
	for (const city of cities) {
		adj[city.id] = [];
	}

	// for every route, add 

	for (const route of routes) {
		// if it's some randome stranded route from nowhere to nowhere, then skip
		if(!adj[route.fromId] || !adj[route.toId]) continue;
		
		// add to the starting city of the route the route
		adj[route.fromId].push({
			toId: route.toId,
			routeId: route.id,
			weight: route.weight
		})

		// if it is not one way, add the route to the other end city of the route

		if(!route.directed) {
			adj[route.toId].push({
				toId: route.fromId,
				routeId: route.id,
				weight: route.weight
			})
		}
	}

	return adj
}

const reconstructPath = (startId: string, endId: string, distances: Record<string, number>, previous: Record<string, string | null>, routes: Route[]) : { nodeIds: string[]; edgeIds: string[] } => {

	// if there is no  end to the path return nothing
	if(distances[endId] === undefined || !Number.isFinite(distances[endId])) 
		return { nodeIds: [], edgeIds: [] }

	const nodeIds: string[] = [];
	let curr: string | null = endId;

	// reverse previous path to build the path for some reason
	while(curr !== null) {
		nodeIds.unshift(curr);
		if(curr === startId) break;
		curr = previous[curr] ?? null;
	}


	// if start is not at the start return nothing
	if(nodeIds[0] !== startId) {
		return { nodeIds: [], edgeIds: [] };
	}


	const edgeIds: string[] = [];

	// go through the routes find the ones that connect and traversable and push them to edgeIds
	for(let i = 0; i < nodeIds.length - 1; i++) {
		const u = nodeIds[i];
		const v = nodeIds[i + 1];

		const matchingRoute = routes.find((r) => {
			const forwardMatch = r.fromId === u && r.toId === v;
			const reverseMatch = !r.directed && r.fromId === v && r.toId === u;
			return forwardMatch || reverseMatch;

		})


		if(matchingRoute) {
			edgeIds.push(matchingRoute.id)
		}
	}

	return { nodeIds, edgeIds }
}



export const doDijkstra = (
	cities: City[],
	routes: Route[],
	startId: string,
	endId: string
) : DijkstraStep[] =>  {

	const steps: DijkstraStep[] = []

	const cityMap = new Map(cities.map((c) => [c.id, c]))
	if(!cityMap.has(startId) || !cityMap.has(endId)) {
		return [];
	}

	const hasNegativeWeight = routes.some((r) => r.weight < 0);
	if(hasNegativeWeight) {
		throw new Error("Negative route weight detected yo")
	}

	const adj = buildAdjacencyList(cities, routes)

	const distances: Record<string, number> = {};
	const previous: Record<string, string | null> = {};
	const visited = new Set<string>();


	for(const city of cities) {
		distances[city.id] = city.id === startId ? 0 : Infinity;
		previous[city.id] = null;
	}

	const getFrontierIds = () => 
		cities
			.filter(c => !visited.has(c.id) && Number.isFinite(distances[c.id]))
			.map(c => c.id);
	
	const pushSnapshot = (
		description: string,
		currentId: string | null,
		activeEdge: CandidateEdge | null,
		shortestPathNodeIds: string[] = [],
		shortestPathEdgeIds: string[] = [],
		unreachable = false
	) => {
		steps.push({
			stepIndex: steps.length,
			description,
			currentId,
			visitedIds: Array.from(visited),
			frontierIds: getFrontierIds(),
			activeEdge,
			distances: { ...distances },
			previous: { ...previous },
			shortestPathNodeIds,
			shortestPathEdgeIds,
			unreachable
		})
	}
	
	pushSnapshot(
		'Initialized: city start id ' + cityMap.get(startId)?.name,
		null,
		null
	)


	while(visited.size < cities.length) {
		let currentId: string | null = null;
		let smallestDist = Infinity;

		// pick the unvisited city with smallest ditance
		for(const city of cities) {
			if(!visited.has(city.id) && distances[city.id] < smallestDist) {
				smallestDist = distances[city.id]
				currentId = city.id;
			}
		}

		if(currentId === null || !Number.isFinite(smallestDist)) break;

		const currentCityName = cityMap.get(currentId)?.name ?? currentId;

		pushSnapshot(
			'Selected ' + currentCityName + ' shortest distance: ' + distances[currentId],
			currentId,
			null
		)

		if(currentId === endId) {
			visited.add(currentId);
			const path = reconstructPath(startId, endId, distances, previous, routes);
			pushSnapshot(
				"We're here, congrats, thanks for the journey! Total cost: " + distances[endId],
				currentId,
				null,
				path.nodeIds,
				path.edgeIds,
				false
			)
			return steps;
		}


		// RELAX??????

		for(const edge of adj[currentId]) {
			if(visited.has(edge.toId)) continue;

			const neighborName = cityMap.get(edge.toId)?.name ?? edge.toId;
			const proposedDistance = distances[currentId] + edge.weight;
			const improved = proposedDistance < distances[edge.toId];

			if(improved) {
				distances[edge.toId] = proposedDistance;
				previous[edge.toId] = currentId;
			}

			const activeEdge: CandidateEdge = {
				routeId: edge.routeId,
				fromId: currentId,
				toId: edge.toId,
				weight: edge.weight,
				proposedDistance,
				improved
			}

			pushSnapshot(
				improved ? `Checking ${currentCityName} -> ${neighborName} (+${edge.weight}): new best distance ${proposedDistance}`:
					`Checking ${currentCityName} → ${neighborName} (+${edge.weight}): ${proposedDistance} is not better than ${distances[edge.toId]}.`,
				currentId,
				activeEdge
			)
		}

		visited.add(currentId);
		pushSnapshot(
		  `Finalized ${currentCityName}; all outgoing routes evaluated.`,
		  currentId,
		  null
		);

	}
	// Loop ended without reaching endId
	const finalPath = reconstructPath(startId, endId, distances, previous, routes);
	const isUnreachable = finalPath.nodeIds.length === 0;

	pushSnapshot(
		isUnreachable
		  ? `No route exists from ${cityMap.get(startId)?.name} to ${cityMap.get(endId)?.name}.`
		  : `Completed search with total cost ${distances[endId]}.`,
		null,
		null,
		finalPath.nodeIds,
		finalPath.edgeIds,
		isUnreachable
	)


	return steps;
}
