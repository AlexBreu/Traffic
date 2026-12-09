import { describe, expect, it } from 'vitest';
import { LEVELS } from '../src/levels';
import { learnHtml, learnSources } from '../src/ui/learn';
import es from '../src/i18n/es.json';
import fuentes from '../docs/fuentes-niveles.json';

const dict = es as Record<string, string>;
const NO_SOURCE = 'Sin fuente verificada';

interface Fuente { titulo: string; url: string; verificada: boolean }
interface Ficha { nivel: number; mexico: string; fuentes: Fuente[] }
const fichas = fuentes as Ficha[];
const fichaDe = (id: number) => fichas.find((f) => f.nivel === id)!;

/** URLs que la investigación no pudo verificar en ningún nivel: no deben aparecer en ninguna tarjeta. */
const verificadas = new Set(fichas.flatMap((f) => f.fuentes.filter((s) => s.verificada === true).map((s) => s.url)));
const noVerificadas = fichas.flatMap((f) => f.fuentes.filter((s) => s.verificada !== true));
const hosts = [...new Set(noVerificadas.map((s) => new URL(s.url).host))];

const links = (html: string) => [...html.matchAll(/<a\b[^>]*>/g)].map((m) => m[0]);
const href = (a: string) => /href="([^"]*)"/.exec(a)?.[1] ?? '';

it('la investigación cubre exactamente los niveles del juego', () => {
  expect(fichas.map((f) => f.nivel).sort((a, b) => a - b)).toEqual(LEVELS.map((l) => l.id).sort((a, b) => a - b));
  expect(LEVELS).toHaveLength(15);
  expect(noVerificadas.length).toBeGreaterThan(0);
  expect(dict['learn.noSource']).toBe(NO_SOURCE);
});

describe.each(LEVELS.map((l) => [l.id, l] as const))('tarjeta «Aprende» del nivel %i', (id, level) => {
  const p = level.i18n + '.learn.';
  const html = learnHtml(level.i18n, 'hobbie');
  const ficha = fichaDe(id);

  it('tiene qué/para qué/cómo, «En la práctica», «Y en México» y «Lo que este juego simplifica»', () => {
    for (const k of ['what', 'why', 'how', 'practice', 'mexico', 'limits']) {
      expect(dict[p + k], p + k).toBeTruthy();
      expect(dict['learn.' + k], 'learn.' + k).toBeTruthy();
      expect(html).toContain(`<strong>${dict['learn.' + k]}</strong>`);
    }
    expect(html).toContain(dict[p + 'practice']);
    expect(html).toContain(dict[p + 'limits']);
  });

  it('«Y en México» sin fuente se muestra con la frase exacta, en gris, y solo entonces', () => {
    const sinFuente = ficha.mexico === NO_SOURCE;
    expect(dict[p + 'mexico'] === NO_SOURCE).toBe(sinFuente);
    expect(html.includes(`<span class="noSource">${NO_SOURCE}</span>`)).toBe(sinFuente);
    if (!sinFuente) expect(html).toContain(dict[p + 'mexico']);
  });

  it('las fuentes mostradas son exactamente las verificadas de la investigación', () => {
    const esperadas = ficha.fuentes.filter((s) => s.verificada === true);
    expect(learnSources(level.i18n)).toEqual(esperadas.map((s) => ({ title: s.titulo, url: s.url })));
    expect(esperadas.length).toBeGreaterThan(0);
    // La numeración no tiene huecos: no hay claves de fuente más allá de las que se muestran.
    const claves = Object.keys(dict).filter((k) => k.startsWith(p + 'source.'));
    expect(claves).toHaveLength(esperadas.length * 2);
  });

  it('todos los enlaces son https, abren en pestaña nueva y vienen de una fuente verificada', () => {
    const as = links(html);
    expect(as).toHaveLength(learnSources(level.i18n).length);
    for (const a of as) {
      expect(href(a)).toMatch(/^https:\/\//);
      expect(a).toContain('target="_blank"');
      expect(a).toContain('rel="noopener"');
      expect(verificadas.has(href(a).replace(/&amp;/g, '&'))).toBe(true);
    }
    expect(html).not.toMatch(/http:\/\//);
  });

  it('ninguna fuente no verificada se renderiza', () => {
    for (const s of noVerificadas) {
      expect(html).not.toContain(s.url);
      expect(html).not.toContain(s.titulo);
    }
    for (const h of hosts) expect(html).not.toContain(h);
    expect(html).not.toContain('NO VERIFICADO');
  });

  it('no deja claves sin traducir a la vista', () => {
    expect(html).not.toMatch(/level\d+\.learn\.|(?<![\w.])learn\.\w+|tier\.\w+\.desc/);
  });
});

it('una sección sin clave no se muestra', () => {
  const html = learnHtml('nivelInexistente', 'hobbie');
  expect(html).not.toContain('class="sourced"');
  expect(html).not.toContain('<a ');
  expect(html).not.toContain(NO_SOURCE);
});

it('los textos corregidos describen lo que hace el motor', () => {
  expect(dict['level11.learn.how']).toContain('entre 6 y 75 m');
  expect(dict['level12.learn.how']).toContain('110 m');
  expect(dict['level14.learn.how']).toContain('3,6 s');
  expect(dict['level16.learn.how']).toContain('1,2 m/s');
  expect(dict['level16.learn.how']).not.toContain('1,0 m/s');
  expect(dict['level6.learn.how']).toContain('1,25 a 1,5');
  expect(dict['level9.learn.limits']).toContain('1,07 m/s');
  expect(dict['level16.learn.limits']).toContain('20 o 30 km/h');
});
