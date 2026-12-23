import { FARM_LAYOUT } from './FarmLayoutData';
import {
  cropItemKey,
  machineGameplay,
  machineSites,
  penBuildingId,
  penPlotId,
  recipeInputs,
  recipeKey,
  recipeOutputs,
  stockCatalog,
} from './FarmCatalog';
import { roadFootprints } from './FarmRoadLayout';
import { FIELD_CLEARANCE, ROAD_CLEARANCE } from './constants/PlacementDefaults';
import type { FarmCatalog } from './types/CatalogTypes';

/**
 * The balance and geometry the server decides with, without names or art. `tools/farm-server-data.ts` writes it into
 * the Go server; `catalogVersion` tells the server that this build shows the same prices.
 */
export function serverCatalog(catalog: FarmCatalog) {
  const economy = catalog.economy!,
    gameplay = catalog.gameplay!;
  return {
    rulesVersion: catalog.rulesVersion!,
    boostSeconds: catalog.boostSecondsPerGem!,
    startingWallet: economy.startingWallet,
    startingInventory: gameplay.startingInventory,
    showWelcome: gameplay.showWelcome,
    rescueEnabled: gameplay.rescueEnabled,
    requireFeedMill: gameplay.requireFeedMill,
    experience: economy.experience,
    refunds: economy.refunds,
    coinPacks: economy.coinPacks,
    kenPerDiamond: economy.kenExchange.kenPerDiamond,
    initialMachines: catalog.initialMachines!,
    gates: Object.entries(gameplay.gates).map(([key, gate]) => ({
      key,
      mode: gate.mode,
      requirements: gate.requirements.map(r => ({ items: r.items, quantity: r.quantity })),
    })),
    fields: Object.entries(economy.fields).map(([id, f]) => ({
      id: Number(id),
      initiallyUnlocked: f.initiallyUnlocked,
      initialLevel: f.initialLevel,
      price: f.unlockPrice,
      requiredLevel: f.requiredLevel,
    })),
    items: stockCatalog(catalog).map(i => ({ key: i.key, tab: i.tab, sellPrice: i.sellPrice })),
    crops: catalog.farm.map(f => ({
      id: f.id,
      item: cropItemKey(f),
      group: f.group,
      price: f.price,
      duration: f.duration,
      yields: f.yields,
      harvestXP: f.harvestXP!,
      requiredLevel: f.requiredLevel!,
    })),
    recipes: catalog.products.map(r => ({
      id: r.id,
      key: recipeKey(r),
      machine: r.machine,
      duration: r.duration,
      inputs: recipeInputs(r),
      outputs: recipeOutputs(r),
      xp: r.xp!,
      requiredLevel: r.requiredLevel!,
      unlock: r.unlock ?? '',
    })),
    animals: catalog.livestock!.map(a => {
      const g = gameplay.animals[a.key];
      return {
        key: a.key,
        feed: a.feed,
        output: a.output,
        quantity: a.quantity,
        duration: a.duration,
        price: a.price,
        xp: a.xp!,
        slots: economy.animals[a.key].slots,
        maxPens: g.maxPens,
        maxCapacity: g.maxCapacity,
        startingCapacity: g.startingCapacity,
        startingAnimals: g.startingAnimals,
        feedPerAnimal: g.feedPerAnimal,
      };
    }),
    machines: catalog.machineTypes!.map(m => {
      const g = machineGameplay(catalog, m.id)!;
      return {
        id: m.id,
        unlock: m.unlock ?? '',
        sites: machineSites(m).map((buildingId, i) => ({
          buildingId,
          price: m.buildSites![i].price,
          requiredLevel: m.buildSites![i].requiredLevel,
        })),
        queueSlots: economy.machines[m.key].queueSlots,
        maxBuildings: g.maxBuildings,
        maxQueueCapacity: g.maxQueueCapacity,
        startingCapacity: g.startingCapacity,
        trayCapacity: g.trayCapacity,
      };
    }),
    pens: catalog.residentPens!.map(p => ({
      plot: penPlotId(p),
      buildingId: penBuildingId(p),
      species: p.species,
      ordinal: p.ordinal ?? 1,
      requiredLevel: p.requiredLevel ?? 1,
      starter: p.initial ?? p.purchasePrice === undefined,
      price: p.purchasePrice ?? null,
      unlock: p.unlock ?? '',
    })),
    layout: {
      snap: FARM_LAYOUT.snap,
      bounds: FARM_LAYOUT.bounds,
      buildings: FARM_LAYOUT.buildings.map(b => ({
        id: b.id,
        kind: b.kind,
        position: b.position,
        footprints: b.footprints,
      })),
      obstacles: FARM_LAYOUT.obstacles.map(o => ({
        clearance: /^R\d/.test(o.id) ? FIELD_CLEARANCE : 0,
        polygon: o.polygon,
      })),
      roadClearance: ROAD_CLEARANCE,
      roads: roadFootprints(FARM_LAYOUT),
    },
  };
}

/** Two 32-bit FNV-1a passes; it only has to notice a different build, not resist forgery. */
export function catalogVersion(catalog: FarmCatalog): string {
  const text = JSON.stringify(serverCatalog(catalog));
  return [0x811c9dc5, 0x01000193]
    .map(seed => {
      let hash = seed;
      for (let i = 0; i < text.length; i++) hash = Math.imul(hash ^ text.charCodeAt(i), 0x01000193);
      return (hash >>> 0).toString(16).padStart(8, '0');
    })
    .join('');
}
