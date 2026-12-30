import { useState } from 'react';
import { GpsStatus } from '@/shared/location/gps-status';
import { useGps } from '@/shared/location/use-gps';
import { useSpeedScale } from '@/shared/location/use-speed-scale';
import { phone } from '@/shared/phone/phone';
import { useWindow } from '@/shared/phone/use-window';
import { Screen } from '@/shared/ui/screen';
import { Segmented } from '@/shared/ui/segmented';
import { HistoryView } from './history-view';
import { PanelView } from './panel-view';
import { SatellitesView } from './satellites-view';
import { TripSheet } from './trip-sheet';
import { TripView } from './trip-view';
import { useRecentSpeeds } from './use-recent-speeds';

const TABS = [
  ['panel', 'Painel'],
  ['trip', 'Viagem'],
  ['satellites', 'Satélites'],
  ['history', 'Histórico'],
] as const;

export function SpeedScreen() {
  useWindow({ orientation: 'any' });
  const [tab, setTab] = useState<(typeof TABS)[number][0]>('panel');
  const gps = useGps({ satellites: tab === 'satellites', askOnOpen: true });
  const speedScale = useSpeedScale();
  const speeds = useRecentSpeeds();
  const [trips, setTrips] = useState(() => phone.trips());
  const [openId, setOpenId] = useState<string | null>(null);
  const opened = trips.find(({ id }) => id === openId);

  return (
    <Screen keepAwake>
      <GpsStatus gps={gps} hideWhenFixed />
      <Segmented
        options={TABS}
        value={tab}
        onChange={(next) => {
          setTab(next);
          setTrips(phone.trips());
        }}
      />
      {tab === 'panel' && (
        <PanelView
          gps={gps}
          speedScale={speedScale}
          onFinish={(id) => {
            setTrips(phone.trips());
            setOpenId(id);
          }}
        />
      )}
      {tab === 'trip' && <TripView state={gps.state} speeds={speeds} scale={speedScale.scale} />}
      {tab === 'satellites' && <SatellitesView satellites={gps.state.satellites} />}
      {tab === 'history' && <HistoryView trips={trips} scale={speedScale.scale} onOpen={setOpenId} />}
      {opened && (
        <TripSheet
          trip={opened}
          scale={speedScale.scale}
          onClose={() => setOpenId(null)}
          onDeleted={() => {
            setOpenId(null);
            setTrips(phone.trips());
          }}
        />
      )}
    </Screen>
  );
}
