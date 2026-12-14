import { lazy, Suspense } from 'react';
import { motion } from 'framer-motion';
import { useLang } from '../lib/i18n';

const Viewport = lazy(() => import('./Viewport'));

export default function StudioLab() {
  const { t } = useLang();
  return (
    <section id="engine" className="studio-lab">
      <motion.div
        initial={{ y: 22, opacity: 0 }}
        whileInView={{ y: 0, opacity: 1 }}
        viewport={{ once: true }}
        className="lab-caption"
      >
        <p className="eyeline" lang="en">Ardeko Labs</p>
        <h2>{t.viewport.title}</h2>
        <p>{t.viewport.lead}</p>
      </motion.div>
      <div className="relative min-w-0">
        <Suspense fallback={<div className="h-[350px] sm:h-[410px] lg:h-[450px]" />}>
          <Viewport />
        </Suspense>
      </div>
    </section>
  );
}
