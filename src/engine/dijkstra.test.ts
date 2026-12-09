import { describe, expect, it } from 'vitest';
import { doDijkstra } from './dijkstra';
import type { City, Route } from '../types/graph';

const makeCities = (names: string[]): City[] =>
  names.map((name, idx) => ({
    id: name.toLowerCase(),
    name,
    x: idx * 120,
    y: idx * 80,
  }));

describe('doDijkstra', () => {
  it('finds the shortest weighted path even when a direct edge has a higher cost', () => {
    // Direct A -> C costs 50, but A -> B (10) -> C (15) costs 25
    const cities = makeCities(['A', 'B', 'C']);
    const routes: Route[] = [
      { id: 'r1', fromId: 'a', toId: 'b', weight: 10 },
      { id: 'r2', fromId: 'b', toId: 'c', weight: 15 },
      { id: 'r3', fromId: 'a', toId: 'c', weight: 50 },
    ];

    const steps = doDijkstra(cities, routes, 'a', 'c');
    const finalStep = steps[steps.length - 1];

    expect(steps.length).toBeGreaterThan(1);
    expect(finalStep.unreachable).toBe(false);
    expect(finalStep.distances.c).toBe(25);
    expect(finalStep.shortestPathNodeIds).toEqual(['a', 'b', 'c']);
    expect(finalStep.shortestPathEdgeIds).toEqual(['r1', 'r2']);
  });

  it('respects directed (one-way) routes vs undirected routes', () => {
    const cities = makeCities(['A', 'B', 'C']);
    const routes: Route[] = [
      // One-way A -> B only (cannot go B -> A via this route)
      { id: 'r1', fromId: 'a', toId: 'b', weight: 5, directed: true },
      { id: 'r2', fromId: 'b', toId: 'c', weight: 5 },
    ];

    // A -> C is reachable
    const forwardSteps = doDijkstra(cities, routes, 'a', 'c');
    expect(forwardSteps[forwardSteps.length - 1].unreachable).toBe(false);
    expect(forwardSteps[forwardSteps.length - 1].distances.c).toBe(10);

    // C -> A is unreachable because A -> B is one-way
    const reverseSteps = doDijkstra(cities, routes, 'c', 'a');
    expect(reverseSteps[reverseSteps.length - 1].unreachable).toBe(true);
    expect(reverseSteps[reverseSteps.length - 1].shortestPathNodeIds).toEqual([]);
  });

  it('marks destination as unreachable when cities are disconnected', () => {
    const cities = makeCities(['Berlin', 'Prague', 'Lisbon', 'Porto']);
    const routes: Route[] = [
      { id: 'r1', fromId: 'berlin', toId: 'prague', weight: 30 },
      { id: 'r2', fromId: 'lisbon', toId: 'porto', weight: 20 },
    ];

    const steps = doDijkstra(cities, routes, 'berlin', 'lisbon');
    const finalStep = steps[steps.length - 1];

    expect(finalStep.unreachable).toBe(true);
    expect(finalStep.distances.lisbon).toBe(Infinity);
    expect(finalStep.shortestPathNodeIds).toEqual([]);
    expect(finalStep.shortestPathEdgeIds).toEqual([]);
  });

  it('handles start and destination being the same city', () => {
    const cities = makeCities(['A', 'B']);
    const routes: Route[] = [{ id: 'r1', fromId: 'a', toId: 'b', weight: 12 }];

    const steps = doDijkstra(cities, routes, 'a', 'a');
    const finalStep = steps[steps.length - 1];

    expect(finalStep.unreachable).toBe(false);
    expect(finalStep.distances.a).toBe(0);
    expect(finalStep.shortestPathNodeIds).toEqual(['a']);
    expect(finalStep.shortestPathEdgeIds).toEqual([]);
  });

  it('records step snapshots with sequential stepIndex and immutable distance copies', () => {
    const cities = makeCities(['A', 'B', 'C']);
    const routes: Route[] = [
      { id: 'r1', fromId: 'a', toId: 'b', weight: 4 },
      { id: 'r2', fromId: 'b', toId: 'c', weight: 6 },
    ];

    const steps = doDijkstra(cities, routes, 'a', 'c');

    // Every step should have a matching stepIndex
    steps.forEach((step, idx) => {
      expect(step.stepIndex).toBe(idx);
    });

    // Step 0 initializes start = 0 and others = Infinity
    expect(steps[0].distances).toEqual({
      a: 0,
      b: Infinity,
      c: Infinity,
    });
  });

  it('throws an error if any route has a negative weight', () => {
    const cities = makeCities(['A', 'B']);
    const routes: Route[] = [{ id: 'r1', fromId: 'a', toId: 'b', weight: -3 }];

    expect(() => doDijkstra(cities, routes, 'a', 'b')).toThrow(
		"Negative route weight detected yo"
    );
  });

  it('returns an empty array if startId or endId does not exist', () => {
    const cities = makeCities(['A', 'B']);
    const routes: Route[] = [{ id: 'r1', fromId: 'a', toId: 'b', weight: 5 }];

    expect(doDijkstra(cities, routes, 'missing', 'b')).toEqual([]);
    expect(doDijkstra(cities, routes, 'a', 'missing')).toEqual([]);
  });
});
