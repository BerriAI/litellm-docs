import React from 'react';
import useBaseUrl from '@docusaurus/useBaseUrl';
import styles from './launch.module.css';

export function AntigravityHero() {
  const logo = useBaseUrl('/img/antigravity-launch/antigravity-icon-full-color.png');
  return (
    <section className={styles.hero} data-full-width>
      <h1>Antigravity subscription support</h1>
      <img src={logo} alt="" width="540" height="540" />
    </section>
  );
}

export function LaunchBody({children}) {
  return <div className={styles.body}>{children}</div>;
}
