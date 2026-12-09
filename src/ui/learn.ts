import { hasText, t } from '../i18n';

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export interface LearnSource {
  title: string;
  url: string;
}

/**
 * Fuentes de un nivel: claves `<nivel>.learn.source.<n>.title|url`, numeradas desde 1 y sin huecos.
 * En es.json solo se escriben las fuentes verificadas de docs/fuentes-niveles.json; además aquí se
 * descarta cualquier enlace que no sea https.
 */
export function learnSources(prefix: string): LearnSource[] {
  const out: LearnSource[] = [];
  for (let i = 1; hasText(`${prefix}.learn.source.${i}.url`); i++) {
    const url = t(`${prefix}.learn.source.${i}.url`);
    if (url.startsWith('https://')) out.push({ title: t(`${prefix}.learn.source.${i}.title`), url });
  }
  return out;
}

/**
 * Tarjeta «Aprende»: qué es, para qué sirve y cómo se calcula lo que enseña el nivel; luego, con
 * fuente, cómo se hace en la práctica, qué dice la norma mexicana y qué simplifica el juego.
 * Cada sección solo aparece si existe su clave.
 */
export function learnHtml(prefix: string, difficulty: string): string {
  const part = (k: string) => (hasText(`${prefix}.learn.${k}`) ? `<p><strong>${t('learn.' + k)}</strong> ${t(`${prefix}.learn.${k}`)}</p>` : '');
  const body = part('what') + part('why') + part('how');
  // «Sin fuente verificada» no se oculta: se muestra tal cual, en gris.
  const mexico = !hasText(`${prefix}.learn.mexico`)
    ? ''
    : t(`${prefix}.learn.mexico`) === t('learn.noSource')
      ? `<p><strong>${t('learn.mexico')}</strong> <span class="noSource">${t('learn.noSource')}</span></p>`
      : part('mexico');
  const sources = learnSources(prefix);
  const sourcesHtml = sources.length
    ? `<h4>${t('learn.sources')}</h4><ul class="sources">${sources
        .map((s) => `<li><a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.title)}</a></li>`)
        .join('')}</ul>`
    : '';
  const sourced = part('practice') + mexico + part('limits') + sourcesHtml;
  const tierNote = hasText(`${prefix}.tier.${difficulty}`) ? `<p class="tierNote">${t(`${prefix}.tier.${difficulty}`)}</p>` : `<p class="tierNote">${t('tier.' + difficulty + '.desc')}</p>`;
  return `<details class="card learn" open><summary>${t('learn.title')}</summary>${body}${tierNote}${sourced ? `<div class="sourced">${sourced}</div>` : ''}</details>`;
}
