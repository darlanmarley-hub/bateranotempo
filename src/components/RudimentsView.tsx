import React, { useState, useRef, useEffect } from 'react';
import { Play, Square, BookOpen, Minus, Plus, Clock, ChevronDown, ChevronUp, Trash2, Edit2, X, Save, Download, Smartphone, Heart, CheckCircle2, Circle, Pause, Activity, Check, Loader2, Lock, Crown, ArrowUpRight, Sparkles, ArrowLeft, Volume2 } from 'lucide-react';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { MetronomeEngine, MetronomeConfig } from '../lib/MetronomeEngine';
import { saveAudioOffline, getPlayableAudioUrl, removeOfflineAudio, getAllDownloadedAudioIds, normalizeAudioUrl } from '../utils/offlineCache';
import { safeStorage } from '../utils/safeStorage';
import {
  fetchUserStudyState,
  saveUserStudyStatePatch,
} from '../utils/cloudSync';
import {
  ACOUSTIC_STUDY_KITS,
  getActiveAcousticKit,
  preloadAcousticKitSamples,
  setActiveAcousticKit,
  triggerRudimentAudioStep,
  type AcousticStudyKitId,
} from '../utils/acousticDrumSynth';
import BonusView from './BonusView';
import ProlongedTrainingModal from './ProlongedTrainingModal';
import SheetMusicViewer from './SheetMusicViewer';
import Rudiments40ScoreView from './Rudiments40ScoreView';
import DrumScoreCreator from './DrumScoreCreator';
import WilcoxonSolosView from './WilcoxonSolosView';
import ReadingInteractiveView from './ReadingInteractiveView';
import PolyrhythmInteractiveView from './PolyrhythmInteractiveView';
import EnduranceGoalsPanel from './EnduranceGoalsPanel';
import PlayAlongNoDrumsView from './PlayAlongNoDrumsView';
import { PozzoliLibraryView } from './PozzoliLibraryView';
import EchoPlayingView from './EchoPlayingView';
import { RhythmMemoryModule } from '../pozzoli/components/rhythm-memory/RhythmMemoryModule';
import { RhythmStreakModule } from '../pozzoli/components/rhythm-streak/RhythmStreakModule';
import { INWARD_PARADIDDLES_STUDIES, PARADIDDLES_SINGLES_STUDIES, PAS_40_RUDIMENTS } from '../data/pas40Rudiments';
import { READING_EXERCISES } from '../data/readingStudies';
import { POLYRHYTHM_EXERCISES } from '../data/polyrhythmStudies';
import { WARMUP_EXERCISES } from '../data/warmupStudies';
import { ENDURANCE_STUDIES } from '../data/enduranceStudies';
import {
  SAMBA_ENDURANCE_STUDIES,
  DEFAULT_SAMBA_ENDURANCE_GOALS,
  SAMBA_ENDURANCE_GOALS_STORAGE_KEY,
} from '../data/sambaEnduranceStudies';
import { WILCOXON_SOLOS } from '../data/wilcoxonSolos';

export interface Rudiment {
  id: string;
  name: string;
  imageUrl?: string;
  videoUrl?: string;
  audioUrl?: string;
  mxlUrl?: string;
  sticking?: string[] | string;
  accents?: number[];
  baseBpm?: number;
  bpmTimeline?: { time: number; bpm: number }[];
  videoClassName?: string;
  containerClassName?: string;
  loop?: boolean;
  loopVideoUrl?: string; // Specific video URL to use when LOOP is ON
  prolongedVideoUrl?: string; // Specific 5-min video URL for full-screen prolonged training modal
  prolongedBaseBpm?: number; // Specific base BPM for 5-min prolonged training modal
  countInDuration?: number; // Duration of count-in in seconds
  loopStart?: number; // Time in seconds after initial count-in for loop repeating
  loopEnd?: number; // Time in seconds where loop ends and repeats back to loopStart
  overlays?: {
    text: string;
    positionClassName: string;
    showAfter?: number;
    hideAfter?: number;
  }[];
  visualizer?: {
    bpm: number;
    offsetSeconds: number;
    notesPerBeat: number; // e.g., 4 for 16th notes
    notes: { x: number; y: number }[]; // X and Y percentages (0-100)
  };
}

export interface ScheduleItem {
  name: string;
  duration: string;
  description: string;
}

export interface Schedule {
  id: string;
  title: string;
  level: string;
  totalDuration: string;
  items: ScheduleItem[];
}

const getCurrentBaseBpm = (rudiment: Rudiment, time: number) => {
  if (!rudiment.bpmTimeline) return rudiment.baseBpm || 80;
  let currentBpm = rudiment.bpmTimeline[0].bpm;
  for (const point of rudiment.bpmTimeline) {
    if (time >= point.time) {
      currentBpm = point.bpm;
    } else {
      break;
    }
  }
  return currentBpm;
};

// Mapeamento aproximado das 16 notas na imagem do Single Stroke Roll
const singleStrokeNotes = Array.from({ length: 16 }).map((_, i) => {
  const startX = 10.5;
  const endX = 89.5;
  const gap = 3.5; // Espaço extra no meio
  const step = (endX - startX - gap) / 15;
  return {
    x: startX + (i * step) + (i >= 8 ? gap : 0),
    y: 42
  };
});

// Placeholder list of rudiments. You can update the URLs when you have them!
const RUDIMENTS: Rudiment[] = [
  {
    id: '1',
    name: 'Single Stroke Roll',
    videoUrl: 'https://www.dropbox.com/scl/fi/03kowohby8nm8qjm3r1v3/single-stroke.mp4?rlkey=9jmbipfe0i9whdnrt0bp8ozqs&st=gqjprx4k&raw=1',
    loopVideoUrl: 'https://www.dropbox.com/scl/fi/pyebn5ckq74icfmm2buc3/single-stroke-roll-loop.mp4?rlkey=1tj1c9ow7ce6s6kmwlihfkf10&st=abpppdvy&raw=1',
    prolongedVideoUrl: 'https://www.dropbox.com/scl/fi/dry0ushhnnyon368of9t6/Single-Stroke-roll-5Min.mp4?rlkey=2imjhtmkx3p65v1pt3voast2m&st=43a4k4fe&raw=1',
    baseBpm: 80,
    prolongedBaseBpm: 80,
    loopStart: 0,
  },
  {
    id: '2',
    name: 'Single Stroke Four',
    videoUrl: 'https://www.dropbox.com/scl/fi/m991y7fiwrrvjcdej7jeg/single-stroke-four.mp4?rlkey=us0u6ecattko2vdxqzpdzdhzl&st=v6uhle3c&raw=1',
    prolongedVideoUrl: 'https://www.dropbox.com/scl/fi/cpijhd6ubmwu5y6shzblz/Single-Stroke-Four-5Min.mp4?rlkey=yz4zv4uojvdkktx52ec2jll2n&st=yqvotad8&raw=1',
    baseBpm: 80,
    prolongedBaseBpm: 80,
  },
  {
    id: '3',
    name: 'Single Stroke Seven',
    videoUrl: 'https://www.dropbox.com/scl/fi/axg7l1d0d6f62wifv6trx/single-stroke-seven.mp4?rlkey=ycelohhr5s7nspykz8zdt1ngy&st=ht6389zc&raw=1',
    prolongedVideoUrl: 'https://www.dropbox.com/scl/fi/59yx8v1cervbfrx103wvo/Single-Stroke-Seven-5Min.mp4?rlkey=xus0tixn228yo02c5dxf8ks1c&st=j19vwmno&raw=1',
    baseBpm: 80,
    prolongedBaseBpm: 80,
  },
  {
    id: '4',
    name: 'Double Stroke Roll',
    videoUrl: 'https://www.dropbox.com/scl/fi/u9kuw0osbhthzl8o4wcap/double-stroke-roll.mp4?rlkey=n6j0eelmnfzihr31s79wfbe04&st=wrkzjfs0&raw=1',
    prolongedVideoUrl: 'https://www.dropbox.com/scl/fi/yuwxd37iqvigvevf6qq0m/Double-Stroke-Roll-5Min.mp4?rlkey=rg2sjzu2kl86qvdyehyi9a90s&st=o4o8vl77&raw=1',
    baseBpm: 80,
    prolongedBaseBpm: 80,
  },
  {
    id: '5',
    name: 'Triple Stroke Roll',
    videoUrl: 'https://www.dropbox.com/scl/fi/rtorjkd3o87x873azn84t/triple-stroke-roll.mp4?rlkey=jgvf1klch6przitzhj9v70ldb&st=28px6sft&raw=1',
    prolongedVideoUrl: 'https://www.dropbox.com/scl/fi/xepiydf535bx1aaftvoke/Triple-Stroke-Roll-5Min.mp4?rlkey=2h6nv0sss2faq9u0r6v2ko547&st=ox8xzskr&raw=1',
    baseBpm: 80,
    prolongedBaseBpm: 80,
  },
  {
    id: '6',
    name: 'Five Stroke Roll',
    videoUrl: 'https://www.dropbox.com/scl/fi/zytjk463jrpb59l2ajzgz/five-stroke-roll.mp4?rlkey=kbprs7pvxrjcae69h7ba8pksm&st=etv8araj&raw=1',
    prolongedVideoUrl: 'https://www.dropbox.com/scl/fi/1kn7vrz6gv2jyiqf8bwoc/Five-Stroke-Roll-5Min.mp4?rlkey=soespt0gq3podyhilx6b4md3w&st=6m167a0z&raw=1',
    baseBpm: 80,
    prolongedBaseBpm: 80,
  },
  {
    id: '7',
    name: 'Five Stroke Roll (Triplet)',
    videoUrl: 'https://www.dropbox.com/scl/fi/mscld0g6dr01yc0ez3ddm/five-stroke-roll-Triplet.mp4?rlkey=2udg5bknyysdpuagkvtoa15wr&st=kk3v38o6&raw=1',
    prolongedVideoUrl: 'https://www.dropbox.com/scl/fi/504d8j9ky7uy0dfhcft7h/Five-Stroke-Roll-Triplet-5Min.mp4?rlkey=hzszq0p9xzmtvx2a9pmvrzr5g&st=vaixrdf2&raw=1',
    baseBpm: 80,
    prolongedBaseBpm: 80,
  },
  {
    id: '8',
    name: 'Six Stroke Roll',
    videoUrl: 'https://www.dropbox.com/scl/fi/s1darf3t7qrdulclsmhf5/six-stroke-roll.mp4?rlkey=8zq1ebh8er11ez0rutiy7glk8&st=d1c3s5b9&raw=1',
    prolongedVideoUrl: 'https://www.dropbox.com/scl/fi/g6vcp6uu7h3j422nk3no4/Six-Stroke-Roll-5Min.mp4?rlkey=l391lnryk9wfqmm1ppbufhi37&st=9zrxs3zt&raw=1',
    baseBpm: 80,
    prolongedBaseBpm: 80,
  },
  {
    id: '9',
    name: 'Seven Stroke Roll',
    videoUrl: 'https://www.dropbox.com/scl/fi/3mjjdsfvf9tcs9k4o3v1a/seven-stroke-roll.mp4?rlkey=qp35f7drp14lfx91e572baw4g&st=76aysotv&raw=1',
    prolongedVideoUrl: 'https://www.dropbox.com/scl/fi/8hth85cy7z7e1m2cy2yp7/Seven-Stroke-Roll-5Min.mp4?rlkey=r9rptttxc7k12udco7k6yn6gf&st=s9jt49zy&raw=1',
    baseBpm: 80,
    prolongedBaseBpm: 80,
  },
  {
    id: '10',
    name: 'Seven Stroke Roll (Triplet)',
    videoUrl: 'https://www.dropbox.com/scl/fi/akit76uwxstzsttp7nixh/seven-stroke-roll-triplet.mp4?rlkey=i63cwqktbte35i7zoe7htdro3&st=7k5hfaej&raw=1',
    prolongedVideoUrl: 'https://www.dropbox.com/scl/fi/s2j1y0us8ccteil0j9os6/Seven-Stroke-Roll-Triplet-5Min.mp4?rlkey=rxe4rl838d4oeqqfc6gp0xrx4&st=xekcgclh&raw=1',
    baseBpm: 80,
    prolongedBaseBpm: 80,
  },
  {
    id: '11',
    name: 'Nine Stroke Roll',
    videoUrl: 'https://www.dropbox.com/scl/fi/ftdeodvz6j9z39oo93mxl/nine-stroke-roll.mp4?rlkey=w56a45omqlmp95vkqv11q5qp3&st=wy6o9p0f&raw=1',
    prolongedVideoUrl: 'https://www.dropbox.com/scl/fi/cgbpm4e5c6xihtinht3sm/Nine-Stroke-Roll-5Min.mp4?rlkey=a688vyhesc012rnorhkaasxqf&st=t5xo8b0a&raw=1',
    baseBpm: 80,
    prolongedBaseBpm: 80,
  },
  {
    id: '12',
    name: 'Ten Stroke Roll',
    videoUrl: 'https://www.dropbox.com/scl/fi/iq1d2iqg0dzsxukksps06/ten-stroke-roll.mp4?rlkey=wzirysfkzs1bvp2z57lxo632k&st=zxvfdx6h&raw=1',
    prolongedVideoUrl: 'https://www.dropbox.com/scl/fi/v7zy79v1tg0p490sgd6am/Ten-Stroke-Roll-5Min.mp4?rlkey=5ruejku11zupgequk4lsxudcy&st=xd41nuid&raw=1',
    baseBpm: 60,
    prolongedBaseBpm: 70,
  },
  {
    id: '13',
    name: 'Eleven Stroke Roll',
    videoUrl: 'https://www.dropbox.com/scl/fi/of6wga6gp0ng2cx23wyx0/eleven-stroke-roll.mp4?rlkey=boewj34ijcprrrl1c8an6v1ei&st=k4buz7uf&raw=1',
    prolongedVideoUrl: 'https://www.dropbox.com/scl/fi/0rjpyjsf6y8qu8v6vc6wn/Eleven-Stroke-Roll-5Min.mp4?rlkey=cbtqloit9t2f8c3m684bpdz8i&st=26jzueos&raw=1',
    baseBpm: 60,
    prolongedBaseBpm: 70,
  },
  {
    id: '14',
    name: 'Thirteen Stroke Roll',
    videoUrl: 'https://www.dropbox.com/scl/fi/m9vlqvwl3fro1pgrujfh3/thirteen-stroke-roll.mp4?rlkey=3rl1cacvjv67xvma76fv3qv9m&st=0yc4qzbt&raw=1',
    prolongedVideoUrl: 'https://www.dropbox.com/scl/fi/jm23cfckkpr76c06qkyiz/Thirteen-Stroke-Roll-5Min.mp4?rlkey=9yh53u5zg6hbs8tpwhtqc5dxw&st=1wfwzzp1&raw=1',
    baseBpm: 120,
    prolongedBaseBpm: 140,
  },
  {
    id: '15',
    name: 'Fifteen Stroke Roll',
    videoUrl: 'https://www.dropbox.com/scl/fi/vs16etvpwd3b172m6mdsu/Fifteen-Stroke-Roll.mp4?rlkey=zyrsjp3p3w2os3x67i37nxjyz&st=sdcemm1h&raw=1',
    prolongedVideoUrl: 'https://www.dropbox.com/scl/fi/60mqz59j7qc6dalu9mchm/Fifteen-Stroke-Roll-5Min.mp4?rlkey=19plhhwslwv1jar9gr1swmboo&st=11r1ivef&raw=1',
    baseBpm: 120,
    prolongedBaseBpm: 130,
  },
  {
    id: '16',
    name: 'Seventeen Stroke Roll',
    videoUrl: 'https://www.dropbox.com/scl/fi/90y8r4rm2kzwbypyfh4ej/seventeen-stroke-roll.mp4?rlkey=bauctqgg5t228onlwu6zzu5kg&st=fims0kch&raw=1',
    prolongedVideoUrl: 'https://www.dropbox.com/scl/fi/yd5tjifgob4wad0ivcwr7/Seventeen-Stroke-Roll-5Min.mp4?rlkey=t1ng0dk9vulzr1vebigutxmyx&st=w3n5z1kp&raw=1',
    baseBpm: 120,
    prolongedBaseBpm: 120,
  },
  {
    id: '17',
    name: 'Single Paradiddle',
    videoUrl: 'https://www.dropbox.com/scl/fi/p8y5xd2iezh50qa3qpvu8/single-paradiddle.mp4?rlkey=lil2pxq587i9xu9y3zfs547k9&st=couqnwsp&raw=1',
    prolongedVideoUrl: 'https://www.dropbox.com/scl/fi/bmz5ui6u6klkmv9vz1z2i/Single-Paradiddle-5Min.mp4?rlkey=0cznje58p80l3fh56at006xr1&st=acki9j7s&raw=1',
  },
  {
    id: '18',
    name: 'Double Paradiddle',
    videoUrl: 'https://www.dropbox.com/scl/fi/r4h9flr91mx7bvsu6zrd9/double-paradiddle.mp4?rlkey=951c9augm3ltagfm0ef7rok51&st=fqosjezz&raw=1',
    prolongedVideoUrl: 'https://www.dropbox.com/scl/fi/zcx145k6qvp0rz89f5sm9/Double-Paradiddle-5min.mp4?rlkey=k6jfn2z0b95cnkimdq3xfekug&st=totig5y2&raw=1',
  },
  {
    id: '19',
    name: 'Triple Paradiddle',
    videoUrl: 'https://www.dropbox.com/scl/fi/p45t2y063tyuhnbk4fyja/triple-paradiddle.mp4?rlkey=52ua8z1yjpzzf8xu44opd989f&st=l5hkepqt&raw=1',
    prolongedVideoUrl: 'https://www.dropbox.com/scl/fi/uexna8ss4399emci6tiwm/Triple-Paradiddle-5Min.mp4?rlkey=0ivi0wo3yvtzv8dkifc75x9dt&st=kmmzva23&raw=1',
  },
  {
    id: '20',
    name: 'Paradiddle-Diddle',
    videoUrl: 'https://www.dropbox.com/scl/fi/m5g5wjdtsqlvnbjw7bnlo/paradiddle-diddle.mp4?rlkey=2024uepqfw546sda0exadd98v&st=ufr49743&raw=1',
    prolongedVideoUrl: 'https://www.dropbox.com/scl/fi/gvyusomlo6ka7byihazaq/Paradiddle-Diddle-5Min.mp4?rlkey=waeb5m7k6yyp3r44246dx5p64&st=7e0m57uw&raw=1',
  },
  {
    id: '20b',
    name: 'Flam Paradiddle Diddle',
    videoUrl: 'https://www.dropbox.com/scl/fi/ofztccipanox8c9o6iccj/flam-paradiddle-diddle.mp4?rlkey=xr6wx2j2wzcc4vlukcr05wrbv&st=u5ltbh1u&raw=1',
    prolongedVideoUrl: 'https://www.dropbox.com/scl/fi/wmtl50ycq74il3jhes78q/Flam-Paradiddle-Diddle-5Min.mp4?rlkey=cagubgphl9nu0i0ofai696ris&st=6swd8i6r&raw=1',
  },
  {
    id: '21',
    name: 'Flam',
    videoUrl: 'https://www.dropbox.com/scl/fi/9762gk0ph66ll9keo89yk/flam.mp4?rlkey=6tk54hcwjc6aaxs38l8b9msjf&st=0ky9s19y&raw=1',
    prolongedVideoUrl: 'https://www.dropbox.com/scl/fi/bwsk9jxil2tbuky7huyy3/Flam-5Min.mp4?rlkey=h2xet5waagc9j8smnpefq1ju4&st=fxe8oba3&raw=1',
  },
  {
    id: '22',
    name: 'Flam Accent',
    videoUrl: 'https://www.dropbox.com/scl/fi/l33mrx04dm9za1t6r9vcx/flam-accent.mp4?rlkey=d77nz4083kjjvmjtwzwfkroib&st=1uomlvn3&raw=1',
    prolongedVideoUrl: 'https://www.dropbox.com/scl/fi/6i3boxfrle9ktynb7urlb/Flam-Accent-5Min.mp4?rlkey=qq8nma5pyy37jyb4khuzzc27l&st=q287kxip&raw=1',
  },
  {
    id: '23',
    name: 'Flam Tap',
    videoUrl: 'https://www.dropbox.com/scl/fi/racza08g8ljr5yyq27sfm/flam-tap.mp4?rlkey=w840mp5yuprlannwfy4z3ficx&st=2bp2kp1z&raw=1',
    prolongedVideoUrl: 'https://www.dropbox.com/scl/fi/7k8cta936pi8f2l8llx0g/Flam-Tap-5Min.mp4?rlkey=islep2rrcdc0ou7fqrai6fi0t&st=hha8y6ys&raw=1',
  },
  {
    id: '24',
    name: 'Flamacue',
    videoUrl: 'https://www.dropbox.com/scl/fi/g0gvj0gg83k11d5r6w06i/flamacue.mp4?rlkey=j1pmi66lhray5tsau0dbztsua&st=c4ni8xns&raw=1',
    prolongedVideoUrl: 'https://www.dropbox.com/scl/fi/uk7kx50k5fok6gj25470y/Flamacue-5min.mp4?rlkey=xaxq4eluiafm1cqwql9yvgtns&st=9bgmazkw&raw=1',
  },
  {
    id: '25',
    name: 'Flam Paradiddle',
    videoUrl: 'https://www.dropbox.com/scl/fi/ulc3jnwhinjdhp2rf55ab/flam-paradiddle.mp4?rlkey=liwzd4esohikrf1gp4nr3tadr&st=i45mqfq5&raw=1',
    prolongedVideoUrl: 'https://www.dropbox.com/scl/fi/dt2zkoxwlhct4pstesawl/Flam-Paradiddle-5Min.mp4?rlkey=8dnh334owm8sjd5qys3oyzchq&st=7boz0r3a&raw=1',
  },
  {
    id: '26',
    name: 'Pataflafla',
    videoUrl: 'https://www.dropbox.com/scl/fi/lls6k7727796jpsu45y6c/pataflafla.mp4?rlkey=5sj51fb4887aiept178e289la&st=w164tm3c&raw=1',
    prolongedVideoUrl: 'https://www.dropbox.com/scl/fi/9y0nk0h7x6hqv3j0udyw2/Pataflafla-5min.mp4?rlkey=e7pw5udc92kgpi3hb39j5diit&st=6mfbeezl&raw=1',
  },
  {
    id: '27',
    name: 'Single Flammed Mill',
    videoUrl: 'https://www.dropbox.com/scl/fi/mogymjydoq7lwjptjs4u4/single-flammed.mp4?rlkey=g3qowbxac9g8qut1y9z8bnc8l&st=t98iq7xn&raw=1',
    prolongedVideoUrl: 'https://www.dropbox.com/scl/fi/v7ugsknyxbjac50a6l829/Single-Flammed-5min.mp4?rlkey=2rj9zzeo6d5mvu6lyp5zn6avq&st=jfkijmld&raw=1',
  },
  {
    id: '28',
    name: 'Swiss Army (Triplet)',
    videoUrl: 'https://www.dropbox.com/scl/fi/ugumiq7q1wo4wyplmby53/swiss-army-triplet.mp4?rlkey=ttz0yp45yphu1wka429dwne12&st=3dgnp0c6&raw=1',
    prolongedVideoUrl: 'https://www.dropbox.com/scl/fi/1zmrisztzdal13w4ylc8t/Swiss-Army-5Min.mp4?rlkey=0tjsh8xw0x7yz8vrt1u86k7bc&st=sdvnndkq&raw=1',
  },
  {
    id: '29',
    name: 'Inverted Flam Tap',
    videoUrl: 'https://www.dropbox.com/scl/fi/5eo8v54ov4c6s8zmb92xq/inverted-flam-tap.mp4?rlkey=46hbsn46uws85kvn7h5c15jhp&st=vu4s0kgd&raw=1',
    prolongedVideoUrl: 'https://www.dropbox.com/scl/fi/vdf843pstovkt9j8d3wgj/Inverted-Flam-Tap-5Min.mp4?rlkey=zn9cymhkhdbqb99co8evem16p&st=dpfk932q&raw=1',
  },
  {
    id: '30',
    name: 'Flam Drag',
    videoUrl: 'https://www.dropbox.com/scl/fi/b0cspff10zcu32oz245qh/flam-drag.mp4?rlkey=1rdrpnrbch2waulpxrv2h1xpy&st=or1a0rlc&raw=1',
    prolongedVideoUrl: 'https://www.dropbox.com/scl/fi/1d51g7h7d8ekv2q6a5f69/Flam-Drag-5Min.mp4?rlkey=vfbmlq2byrs1vgsaep6h9xlz5&st=l66h6mia&raw=1',
  },
  {
    id: '31',
    name: 'Drag',
    videoUrl: 'https://www.dropbox.com/scl/fi/q5fxur3uafczo78eenisf/drag.mp4?rlkey=6tfksgpng7hcwkokq0xbf52r3&st=zpi2bqkl&raw=1',
    prolongedVideoUrl: 'https://www.dropbox.com/scl/fi/2zdo8nzuuaqqte6rj593z/Drag-5Min.mp4?rlkey=juqvjp64hcg6ljzqddja1mhe7&st=mke6wgq3&raw=1',
  },
  {
    id: '32',
    name: 'Single Drag Tap',
    videoUrl: 'https://www.dropbox.com/scl/fi/ttc681lyz0z10tv4xsrsu/single-drag-tap.mp4?rlkey=6ob13cqqri2qm445llv8r3795&st=57ll9yly&raw=1',
    prolongedVideoUrl: 'https://www.dropbox.com/scl/fi/nh4lso4lwxiiuvkuqr0by/Single-Drag-Tap-5Min.mp4?rlkey=2yi3db1jycrpvngwrw71ie2ge&st=dn09uf25&raw=1',
  },
  {
    id: '33',
    name: 'Double Drag Tap',
    videoUrl: 'https://www.dropbox.com/scl/fi/53k00e3emvq4om3yjvs90/double-drag-tap.mp4?rlkey=3uc62cldetik1mljzqwqoy2ya&st=owomv5s2&raw=1',
    prolongedVideoUrl: 'https://www.dropbox.com/scl/fi/w7hkl82ce7xfpij0tff0l/Double-Drag-Tap-5min.mp4?rlkey=r0urdpctb1d52z79ztnygvxa8&st=sw6e3wdz&raw=1',
  },
  {
    id: '34',
    name: 'Drag Paradiddle 1',
    videoUrl: 'https://www.dropbox.com/scl/fi/n3isildh9k98e8fv4lyor/drag-paradiddle-1.mp4?rlkey=kjmjsqz5g3tui06nn26n99lnq&st=fh703832&raw=1',
    prolongedVideoUrl: 'https://www.dropbox.com/scl/fi/yn9w7f6d0q6ulxuklwzun/Drag-Paradiddle-1-5Min.mp4?rlkey=7zbjiunyydptzyipvjt99lzu3&st=bacezjk7&raw=1',
  },
  {
    id: '35',
    name: 'Drag Paradiddle #2',
    videoUrl: 'https://www.dropbox.com/scl/fi/mxzx85hc89ik7lv4l2m92/drag-paradiddle-2.mp4?rlkey=bkmbldl92ekf0ogz4bqi6qcvn&st=ej17dmtu&raw=1',
    prolongedVideoUrl: 'https://www.dropbox.com/scl/fi/akvpezzp300rn5xs8pw9u/Drag-Paradiddle-2-5min.mp4?rlkey=ychrkiovve3kfrofp40z4fo1c&st=j9ii5nr3&raw=1',
  },
  {
    id: '36',
    name: 'Single Ratamacue',
    videoUrl: 'https://www.dropbox.com/scl/fi/el45ogmoo7yxzzxl15tmn/single-ratamacue.mp4?rlkey=lanwh56mjddc8d3i8jlihors2&st=288q4je3&raw=1',
    prolongedVideoUrl: 'https://www.dropbox.com/scl/fi/zn1x6nymbv417egggxc55/Single-Ratamacue-5min.mp4?rlkey=ihedy5qh50tb8sybxh9dr4if5&st=y8c9rbn4&raw=1',
  },
  {
    id: '37',
    name: 'Double Ratamacue',
    videoUrl: 'https://www.dropbox.com/scl/fi/s6gjgt0oc01rmy661uej0/double-ratamacue.mp4?rlkey=kadtg1z62ajgq2zri2t0xmwf8&st=cuhpww9i&raw=1',
    prolongedVideoUrl: 'https://www.dropbox.com/scl/fi/insgyk2ksuo285olnvb4q/Double-Ratamacue-5Min.mp4?rlkey=cselri3lu2tx4gp6doy36z1iu&st=64icxjxt&raw=1',
  },
  {
    id: '38',
    name: 'Triple Ratamacue',
    videoUrl: 'https://www.dropbox.com/scl/fi/u7a9cg92xufp1e9fnzzu3/triple-ratamacue.mp4?rlkey=bqdtvswb8tnwnawi092drmw72&st=ujv5rndp&raw=1',
    prolongedVideoUrl: 'https://www.dropbox.com/scl/fi/3rikulx2vh1ld7ro8uhj6/Triple-Ratamacue-5Min.mp4?rlkey=aejsl5klgsaftig2nntx5wudq&st=9yugkoc6&raw=1',
  }
];

const POLYRHYTHMS: Rudiment[] = [
  {
    id: 'poly-warmup',
    name: 'Aquecimento/Warm-up',
    videoUrl: 'https://www.dropbox.com/scl/fi/cpud700cqddvmauvkyugl/aquecimento-warm-up-80BPM.mp4?rlkey=dn986anedbgby70ygtzhcav7d&st=ns3qnuuv&raw=1',
    baseBpm: 80,
    videoClassName: 'w-full h-full block object-cover scale-[0.90] [clip-path:inset(4%_0_4%_0)]',
    containerClassName: 'relative w-full max-w-sm mx-auto overflow-hidden rounded-xl bg-white flex items-center justify-center aspect-[9/16]',
  },
  {
    id: 'poly-1',
    name: 'Polirritmia 01',
    videoUrl: 'https://www.dropbox.com/scl/fi/ol9u2m65dmy4azz86t6xi/Rhythm-Coordination-rhythm-musiclesson-drums-drummer-percussion-Rhythm-Drumming-Exercises-Gridmic-1080p.mp4?rlkey=5a5v7xmsw7hoye1ux8hmvvu6m&st=1n95bgw2&raw=1',
    baseBpm: 60,
    bpmTimeline: [
      { time: 0, bpm: 60 },
      { time: 24, bpm: 80 }
    ],
    videoClassName: 'w-full h-full block object-cover invert grayscale brightness-125 contrast-150 scale-[1.15] sm:scale-[1.2] translate-y-[3%]',
    containerClassName: 'relative w-full max-w-sm mx-auto overflow-hidden rounded-xl bg-white flex items-center justify-center aspect-[9/16]',
    overlays: [
      { text: 'Mão esquerda', positionClassName: 'absolute top-4 left-4 sm:left-6 text-black font-black text-sm sm:text-base bg-white/90 px-2 py-1 rounded shadow-md z-20' },
      { text: 'Mão direita', positionClassName: 'absolute top-4 right-4 sm:right-6 text-black font-black text-sm sm:text-base bg-white/90 px-2 py-1 rounded shadow-md z-20' }
    ]
  },
  {
    id: 'poly-1-b',
    name: 'Polirritmia 02',
    videoUrl: 'https://www.dropbox.com/scl/fi/syagdgoswifm4co2bbkcr/polirritmia2.mp4?rlkey=zvoo6sfhcrs71f8dxlpd4wewa&st=r4xtwkr1&raw=1',
    baseBpm: 153,
    videoClassName: 'w-full h-full block object-cover invert grayscale brightness-125 contrast-150 scale-[1.15] sm:scale-[1.2] translate-y-[3%]',
    containerClassName: 'relative w-full max-w-sm mx-auto overflow-hidden rounded-xl bg-white flex items-center justify-center aspect-[9/16]',
    overlays: [
      { text: 'Mão esquerda', positionClassName: 'absolute top-4 left-4 sm:left-6 text-black font-black text-sm sm:text-base bg-white/90 px-2 py-1 rounded shadow-md z-20', hideAfter: 10 },
      { text: 'Mão direita', positionClassName: 'absolute top-4 right-4 sm:right-6 text-black font-black text-sm sm:text-base bg-white/90 px-2 py-1 rounded shadow-md z-20', hideAfter: 10 },
      { text: 'Mão direita', positionClassName: 'absolute top-4 left-4 sm:left-6 text-black font-black text-sm sm:text-base bg-white/90 px-2 py-1 rounded shadow-md z-20', showAfter: 10 },
      { text: 'Mão esquerda', positionClassName: 'absolute top-4 right-4 sm:right-6 text-black font-black text-sm sm:text-base bg-white/90 px-2 py-1 rounded shadow-md z-20', showAfter: 10 }
    ]
  },
  {
    id: 'poly-4',
    name: 'Polirritmia 03',
    videoUrl: 'https://www.dropbox.com/scl/fi/8lr2u00fqicnxw12y9i2y/polirritmia3.mp4?rlkey=2v4cw1k110eqyxrof5yn9tri1&st=gsxyoy3r&raw=1',
    baseBpm: 120,
    videoClassName: 'w-full h-full block object-cover invert grayscale brightness-125 contrast-150 scale-[1.15] sm:scale-[1.2] translate-y-[3%]',
    containerClassName: 'relative w-full max-w-sm mx-auto overflow-hidden rounded-xl bg-white flex items-center justify-center aspect-[9/16]',
    overlays: [
      { text: 'Mão esquerda', positionClassName: 'absolute top-4 left-4 sm:left-6 text-black font-black text-sm sm:text-base bg-white/90 px-2 py-1 rounded shadow-md z-20' },
      { text: 'Mão direita', positionClassName: 'absolute top-4 right-4 sm:right-6 text-black font-black text-sm sm:text-base bg-white/90 px-2 py-1 rounded shadow-md z-20' }
    ]
  }
];

const READING: Rudiment[] = [
  {
    id: 'poly-2',
    name: 'Leitura 1',
    videoUrl: 'https://www.dropbox.com/scl/fi/r5cmcjqr40l5hgkd5zhcv/leitura-01.mp4?rlkey=7d5z01nhiaxb7i1ssnjix3xmi&st=9qq8lnz8&raw=1',
    baseBpm: 80,
    bpmTimeline: [
      { time: 0, bpm: 80 },
      { time: 73, bpm: 100 }
    ],
    videoClassName: 'w-full h-full block object-cover brightness-125 contrast-150 scale-[0.90]',
    containerClassName: 'relative w-full max-w-sm mx-auto overflow-hidden rounded-xl bg-white flex items-center justify-center aspect-[9/16]',
  },
  {
    id: 'poly-3',
    name: 'Leitura 2',
    videoUrl: 'https://www.dropbox.com/scl/fi/me9px8yhvs0v0wgiuexjy/leitura-02.mp4?rlkey=2598p9nph6zc6z2gi0nr9ig12&st=5gj9mg47&raw=1',
    baseBpm: 70,
    videoClassName: 'w-full h-full block object-cover brightness-125 contrast-150 scale-[0.90]',
    containerClassName: 'relative w-full max-w-sm mx-auto overflow-hidden rounded-xl bg-white flex items-center justify-center aspect-[9/16]',
  },
  {
    id: 'poly-5',
    name: 'Leitura 3',
    videoUrl: 'https://www.dropbox.com/scl/fi/aw0h4gqx9lb2p1s3yvff8/leitura3.mp4?rlkey=zjnn6cr2qxo7rd1n6m6b8f7la&st=bt9lycdm&raw=1',
    baseBpm: 60,
    bpmTimeline: [
      { time: 0, bpm: 60 },
      { time: 49, bpm: 80 }
    ],
    videoClassName: 'w-full h-full block object-cover invert grayscale brightness-125 contrast-150 scale-[0.90]',
    containerClassName: 'relative w-full max-w-sm mx-auto overflow-hidden rounded-xl bg-white flex items-center justify-center aspect-[9/16]',
  },
  {
    id: 'poly-6',
    name: 'Leitura 4',
    videoUrl: 'https://www.dropbox.com/scl/fi/9tgc2lvjleb51ad2zcgmh/leitura04.mp4?rlkey=2lsw7pt3ygmhmkhhpfvsgp8id&st=hailil5e&raw=1',
    baseBpm: 60,
    bpmTimeline: [
      { time: 0, bpm: 60 },
      { time: 49, bpm: 80 }
    ],
    videoClassName: 'w-full h-full block object-cover invert grayscale brightness-125 contrast-150 scale-[0.90]',
    containerClassName: 'relative w-full max-w-sm mx-auto overflow-hidden rounded-xl bg-white flex items-center justify-center aspect-[9/16]',
  },
  {
    id: 'poly-7',
    name: 'Leitura 5',
    videoUrl: 'https://www.dropbox.com/scl/fi/ojg9ml714jchmz0nd2pve/leitura05.mp4?rlkey=tp4eu4kc7jjyhprlzd723ro6z&st=nwe6ehqv&raw=1',
    baseBpm: 60,
    videoClassName: 'w-full h-full block object-cover scale-[0.90] [clip-path:inset(4%_0_4%_0)]',
    containerClassName: 'relative w-full max-w-sm mx-auto overflow-hidden rounded-xl bg-white flex items-center justify-center aspect-[9/16]',
  },
  {
    id: 'poly-8',
    name: 'Leitura 6',
    videoUrl: 'https://www.dropbox.com/scl/fi/sh1sqonqsxaedvrxjt5q1/leitura06.mp4?rlkey=w76yjp2h7bhol4ddbw47smbde&st=kwh4ke4m&raw=1',
    baseBpm: 60,
    videoClassName: 'w-full h-full block object-cover scale-[0.90] [clip-path:inset(4%_0_4%_0)]',
    containerClassName: 'relative w-full max-w-sm mx-auto overflow-hidden rounded-xl bg-white flex items-center justify-center aspect-[9/16]',
  },
  {
    id: 'poly-9',
    name: 'Leitura 7',
    videoUrl: 'https://www.dropbox.com/scl/fi/34k440t27vpxayajjmipo/leitura07-60BPM.mp4?rlkey=8abvujk6joolj1x2dzg2kj55s&st=uaa1enw7&raw=1',
    baseBpm: 60,
    videoClassName: 'w-full h-full block object-cover scale-[0.90] [clip-path:inset(4%_0_4%_0)]',
    containerClassName: 'relative w-full max-w-sm mx-auto overflow-hidden rounded-xl bg-white flex items-center justify-center aspect-[9/16]',
  },
  {
    id: 'poly-10',
    name: 'Leitura 8',
    videoUrl: 'https://www.dropbox.com/scl/fi/1uh24ut9v9wx3hhwd0iwu/leitura08-100BPM.mp4?rlkey=533yh780kf59jmsy5pdjn61g3&st=uwjjgo76&raw=1',
    baseBpm: 100,
    videoClassName: 'w-full h-full block object-cover scale-[0.90] [clip-path:inset(4%_0_4%_0)]',
    containerClassName: 'relative w-full max-w-sm mx-auto overflow-hidden rounded-xl bg-white flex items-center justify-center aspect-[9/16]',
  },
  {
    id: 'poly-11',
    name: 'Leitura 9',
    videoUrl: 'https://www.dropbox.com/scl/fi/lr0ga6f7izxxrmfd8qitw/leitura09-120BPM.mp4?rlkey=nknjzvxcdom53xaqw6l3w627r&st=zvvb2hni&raw=1',
    baseBpm: 120,
    videoClassName: 'w-full h-full block object-cover scale-[0.90] [clip-path:inset(4%_0_4%_0)]',
    containerClassName: 'relative w-full max-w-sm mx-auto overflow-hidden rounded-xl bg-white flex items-center justify-center aspect-[9/16]',
  },
  {
    id: 'poly-12',
    name: 'Leitura 10',
    videoUrl: 'https://www.dropbox.com/scl/fi/xlk7pfsqf3uiekvewshrl/leitura10-70BPM.mp4?rlkey=iywkt7zimlbsdidoycrv2bltc&st=3d75m5yp&raw=1',
    baseBpm: 70,
    videoClassName: 'w-full h-full block object-cover scale-[0.90] [clip-path:inset(4%_0_4%_0)]',
    containerClassName: 'relative w-full max-w-sm mx-auto overflow-hidden rounded-xl bg-white flex items-center justify-center aspect-[9/16]',
  },
  {
    id: 'poly-13',
    name: 'Leitura 11',
    videoUrl: 'https://www.dropbox.com/scl/fi/tu1xtdf5uzjtmrzud2wvf/leitura11-110BPM.mp4?rlkey=1hvlg1oncy9zazrpphfo4zn2e&st=t864j37q&raw=1',
    baseBpm: 110,
    videoClassName: 'w-full h-full block object-cover scale-[0.90] [clip-path:inset(4%_0_4%_0)]',
    containerClassName: 'relative w-full max-w-sm mx-auto overflow-hidden rounded-xl bg-white flex items-center justify-center aspect-[9/16]',
  },
  {
    id: 'poly-14',
    name: 'Leitura 12',
    videoUrl: 'https://www.dropbox.com/scl/fi/z5pvamggxe3j7vbder3bq/leitura12-75BPM.mp4?rlkey=jh6aicoldugdk1icik16ynlmt&st=3e3cnif3&raw=1',
    baseBpm: 75,
    videoClassName: 'w-full h-full block object-cover scale-[0.90] [clip-path:inset(4%_0_4%_0)]',
    containerClassName: 'relative w-full max-w-sm mx-auto overflow-hidden rounded-xl bg-white flex items-center justify-center aspect-[9/16]',
  },
  {
    id: 'poly-15',
    name: 'Leitura 13',
    videoUrl: 'https://www.dropbox.com/scl/fi/elrl12gm60874g3x8sv70/leitura13-65BPM.mp4?rlkey=8akmek33117tz5mfi14kicbwe&st=spq412cb&raw=1',
    baseBpm: 65,
    videoClassName: 'w-full h-full block object-cover scale-[0.90] [clip-path:inset(4%_0_4%_0)]',
    containerClassName: 'relative w-full max-w-sm mx-auto overflow-hidden rounded-xl bg-white flex items-center justify-center aspect-[9/16]',
  },
  {
    id: 'poly-16',
    name: 'Leitura 14',
    videoUrl: 'https://www.dropbox.com/scl/fi/gjwomasy0rzkz90ce2ens/leitura14-95BPM.mp4?rlkey=yj0r3w1bkpszkluiogicj7i05&st=f0ym6ap8&raw=1',
    baseBpm: 95,
    videoClassName: 'w-full h-full block object-cover scale-[0.90] [clip-path:inset(4%_0_4%_0)]',
    containerClassName: 'relative w-full max-w-sm mx-auto overflow-hidden rounded-xl bg-white flex items-center justify-center aspect-[9/16]',
  },
  {
    id: 'poly-17',
    name: 'Leitura 15',
    videoUrl: 'https://www.dropbox.com/scl/fi/nmxhjua2wb33lae9ufnr8/leitura15.mp4?rlkey=q3n7ufix7t7nz3nd3jah71mcq&st=eo760nhz&raw=1',
    baseBpm: 75,
    videoClassName: 'w-full h-full block object-cover scale-[0.90] [clip-path:inset(4%_0_4%_0)]',
    containerClassName: 'relative w-full max-w-sm mx-auto overflow-hidden rounded-xl bg-white flex items-center justify-center aspect-[9/16]',
  },
  {
    id: 'poly-18',
    name: 'Leitura 16',
    videoUrl: 'https://www.dropbox.com/scl/fi/ub9n8e6iheuakuo6yz1wi/leitura16.mp4?rlkey=r2jix3nk5jwauk6obw0c1nyj0&st=2kl0m9e8&raw=1',
    baseBpm: 67,
    videoClassName: 'w-full h-full block object-cover scale-[0.90] [clip-path:inset(4%_0_4%_0)]',
    containerClassName: 'relative w-full max-w-sm mx-auto overflow-hidden rounded-xl bg-white flex items-center justify-center aspect-[9/16]',
  },
  {
    id: 'poly-19',
    name: 'Leitura 17',
    videoUrl: 'https://www.dropbox.com/scl/fi/7apek3kouti8jmb8ab990/leitura17.mp4?rlkey=8uqsqqa683ri6nmtv17tt3l2u&st=ozagi3c1&raw=1',
    baseBpm: 65,
    videoClassName: 'w-full h-full block object-cover scale-[0.90] [clip-path:inset(4%_0_4%_0)]',
    containerClassName: 'relative w-full max-w-sm mx-auto overflow-hidden rounded-xl bg-white flex items-center justify-center aspect-[9/16]',
  },
  {
    id: 'poly-20',
    name: 'Leitura 18',
    videoUrl: 'https://www.dropbox.com/scl/fi/oz085reyosm216o1zcbgc/leitura18.mp4?rlkey=k383ky7wc3o7ecvwgokimmlrb&st=dry5f1n4&raw=1',
    baseBpm: 90,
    videoClassName: 'w-full h-full block object-cover scale-[0.90] [clip-path:inset(4%_0_4%_0)]',
    containerClassName: 'relative w-full max-w-sm mx-auto overflow-hidden rounded-xl bg-white flex items-center justify-center aspect-[9/16]',
  },
  {
    id: 'poly-21',
    name: 'Leitura 19',
    videoUrl: 'https://www.dropbox.com/scl/fi/q5irqcx919ja17idoe5sy/leitura19.mp4?rlkey=b97k6ik226rnob0ff5675ubeh&st=sxoqvyvk&raw=1',
    baseBpm: 65,
    videoClassName: 'w-full h-full block object-cover scale-[0.90] [clip-path:inset(4%_0_4%_0)]',
    containerClassName: 'relative w-full max-w-sm mx-auto overflow-hidden rounded-xl bg-white flex items-center justify-center aspect-[9/16]',
  },
  {
    id: 'poly-22',
    name: 'Leitura 20',
    videoUrl: 'https://www.dropbox.com/scl/fi/eywvb4avmh0rfdu4qu6nh/leitura20.mp4?rlkey=g091n352p0ku0sbyo2d141wqk&st=jouj1sma&raw=1',
    baseBpm: 85,
    videoClassName: 'w-full h-full block object-cover scale-[0.90] [clip-path:inset(4%_0_4%_0)]',
    containerClassName: 'relative w-full max-w-sm mx-auto overflow-hidden rounded-xl bg-white flex items-center justify-center aspect-[9/16]',
  }
];

const PARADIDDLES: Rudiment[] = [
  {
    id: 'paradiddle-parte-1',
    name: 'Paradiddle Single 01',
    videoUrl: 'https://www.dropbox.com/scl/fi/uz8k8dgy4rgc350xkrokv/paradiddles-parte1.mp4?rlkey=f6c49y2ble7y5csrigd5uwmex&st=9jaehohy&raw=1',
    mxlUrl: 'https://www.dropbox.com/scl/fi/1c7s0au3xatnu0kck9r7k/single-paradiddle.mxl?rlkey=qhdkq81w9m54fk52vur3qv5hc&st=0a6suy4b&raw=1',
    audioUrl: 'https://www.dropbox.com/scl/fi/l55yu423d71hg1296e4do/caixa-forte.wav?rlkey=b9exw7lwysbp58kzq4ulogoyj&st=ix7cey3d&raw=1',
    sticking: ['R', 'L', 'R', 'R', 'L', 'R', 'L', 'L', 'R', 'L', 'R', 'R', 'L', 'R', 'L', 'L'],
    accents: [0, 4, 8, 12],
    baseBpm: 60,
    videoClassName: 'w-full h-full block object-cover scale-[1.02] grayscale',
    containerClassName: 'relative w-full max-w-lg mx-auto overflow-hidden rounded-xl bg-black flex items-center justify-center aspect-[16/5] sm:aspect-[16/4]',
  },
  {
    id: 'paradiddle-parte-2',
    name: 'Paradiddle Single 02',
    videoUrl: 'https://www.dropbox.com/scl/fi/cuw9l1s1xx6v9xu6zhwbu/paradiddles-parte2.mp4?rlkey=kuxsjhavcr4xyre9wtlcyylg0&st=es4yoxj1&raw=1',
    mxlUrl: 'https://www.dropbox.com/scl/fi/axfhoqgmsyz11yeanph12/single-paradiddle-acento2.mxl?rlkey=kywfvsmbm8rk6thuilo6wps8f&st=r0le3ias&raw=1',
    audioUrl: 'https://www.dropbox.com/scl/fi/l55yu423d71hg1296e4do/caixa-forte.wav?rlkey=b9exw7lwysbp58kzq4ulogoyj&st=ix7cey3d&raw=1',
    sticking: ['R', 'L', 'R', 'R', 'L', 'R', 'L', 'L', 'R', 'L', 'R', 'R', 'L', 'R', 'L', 'L'],
    accents: [1, 5, 9, 13],
    baseBpm: 60,
    videoClassName: 'w-full h-full block object-cover scale-[1.02] grayscale',
    containerClassName: 'relative w-full max-w-lg mx-auto overflow-hidden rounded-xl bg-black flex items-center justify-center aspect-[16/5] sm:aspect-[16/4]',
  },
  {
    id: 'paradiddle-parte-3',
    name: 'Paradiddle Single 03',
    videoUrl: 'https://www.dropbox.com/scl/fi/lule3yr8ffmumm57e7bw1/paradiddles-parte3.mp4?rlkey=xqw9lfkdfr1de9ok7rw26z689&st=uh363aow&raw=1',
    mxlUrl: 'https://www.dropbox.com/scl/fi/lt3luruod77a1mxjh0986/single-paradiddle-acento3.mxl?rlkey=s10yk6gg95w6ikwaefrxejc1b&st=y7b94cm5&raw=1',
    audioUrl: 'https://www.dropbox.com/scl/fi/l55yu423d71hg1296e4do/caixa-forte.wav?rlkey=b9exw7lwysbp58kzq4ulogoyj&st=ix7cey3d&raw=1',
    sticking: ['R', 'L', 'R', 'R', 'L', 'R', 'L', 'L', 'R', 'L', 'R', 'R', 'L', 'R', 'L', 'L'],
    accents: [2, 6, 10, 14],
    baseBpm: 60,
    videoClassName: 'w-full h-full block object-cover scale-[1.02] grayscale',
    containerClassName: 'relative w-full max-w-lg mx-auto overflow-hidden rounded-xl bg-black flex items-center justify-center aspect-[16/5] sm:aspect-[16/4]',
  },
  {
    id: 'paradiddle-parte-4',
    name: 'Paradiddle Single 04',
    videoUrl: 'https://www.dropbox.com/scl/fi/b8gnrpbl1tizefjmkevra/paradiddles-parte4.mp4?rlkey=119utzj65tgxygwzsbyhaj3ne&st=95og3pb8&raw=1',
    mxlUrl: 'https://www.dropbox.com/scl/fi/l8nv9aue28xv9tlk9v5qx/single-paradiddle-acento4.mxl?rlkey=rflcl0d9qhb627tiul7n3zahd&st=ux7749v5&raw=1',
    audioUrl: 'https://www.dropbox.com/scl/fi/l55yu423d71hg1296e4do/caixa-forte.wav?rlkey=b9exw7lwysbp58kzq4ulogoyj&st=ix7cey3d&raw=1',
    sticking: ['R', 'L', 'R', 'R', 'L', 'R', 'L', 'L', 'R', 'L', 'R', 'R', 'L', 'R', 'L', 'L'],
    accents: [3, 7, 11, 15],
    baseBpm: 60,
    videoClassName: 'w-full h-full block object-cover scale-[1.02] grayscale',
    containerClassName: 'relative w-full max-w-lg mx-auto overflow-hidden rounded-xl bg-black flex items-center justify-center aspect-[16/5] sm:aspect-[16/4]',
  },
  {
    id: 'paradiddle-parte-5',
    name: 'Paradiddle Single 05',
    videoUrl: 'https://www.dropbox.com/scl/fi/bdhj5ypy36q1vl3t5k3mw/paradiddles-parte5.mp4?rlkey=luenjc77ewxj4vo8lvmmlrqpy&st=36ihm9ex&raw=1',
    mxlUrl: 'https://www.dropbox.com/scl/fi/jfan4ug1x4s9iip3tvjjt/single-paradiddle-acento5.mxl?rlkey=0tr067r9qif76lct712t8tghw&st=mpgjkqtm&raw=1',
    audioUrl: 'https://www.dropbox.com/scl/fi/l55yu423d71hg1296e4do/caixa-forte.wav?rlkey=b9exw7lwysbp58kzq4ulogoyj&st=ix7cey3d&raw=1',
    sticking: ['R', 'L', 'R', 'R', 'L', 'R', 'L', 'L', 'R', 'L', 'R', 'R', 'L', 'R', 'L', 'L'],
    accents: [0, 1, 4, 5, 8, 9, 12, 13],
    baseBpm: 60,
    videoClassName: 'w-full h-full block object-cover scale-[1.02] grayscale',
    containerClassName: 'relative w-full max-w-lg mx-auto overflow-hidden rounded-xl bg-black flex items-center justify-center aspect-[16/5] sm:aspect-[16/4]',
  },
  {
    id: 'paradiddle-parte-6',
    name: 'Paradiddle Single 06',
    videoUrl: 'https://www.dropbox.com/scl/fi/bko97vadi8wehldrevhu2/paradiddles-parte6.mp4?rlkey=l7c5tgfmolk1se95xcmnadg6o&st=5ho07jkw&raw=1',
    mxlUrl: 'https://www.dropbox.com/scl/fi/pojbyg4zl7r2e82ql0997/single-paradiddle-acento6.mxl?rlkey=l7r8mvz7b630x07gglerlfkpu&st=6jv7qv42&raw=1',
    audioUrl: 'https://www.dropbox.com/scl/fi/l55yu423d71hg1296e4do/caixa-forte.wav?rlkey=b9exw7lwysbp58kzq4ulogoyj&st=ix7cey3d&raw=1',
    sticking: ['R', 'L', 'R', 'R', 'L', 'R', 'L', 'L', 'R', 'L', 'R', 'R', 'L', 'R', 'L', 'L'],
    accents: [1, 2, 5, 6, 9, 10, 13, 14],
    baseBpm: 60,
    videoClassName: 'w-full h-full block object-cover scale-[1.02] grayscale',
    containerClassName: 'relative w-full max-w-lg mx-auto overflow-hidden rounded-xl bg-black flex items-center justify-center aspect-[16/5] sm:aspect-[16/4]',
  },
  {
    id: 'paradiddle-parte-7',
    name: 'Paradiddle Single 07',
    videoUrl: 'https://www.dropbox.com/scl/fi/tu3oq8a8wxe1inw4wodwg/paradiddles-parte7.mp4?rlkey=gg64c28jlvklq2uebqa4hf30r&st=w4gnzv0h&raw=1',
    mxlUrl: 'https://www.dropbox.com/scl/fi/c1mc6c51fgjt7h45leo3i/single-paradiddle-acento7.mxl?rlkey=1l82hfnnairgvheyou8bwmwek&st=1qskeyhq&raw=1',
    audioUrl: 'https://www.dropbox.com/scl/fi/l55yu423d71hg1296e4do/caixa-forte.wav?rlkey=b9exw7lwysbp58kzq4ulogoyj&st=ix7cey3d&raw=1',
    sticking: ['R', 'L', 'R', 'R', 'L', 'R', 'L', 'L', 'R', 'L', 'R', 'R', 'L', 'R', 'L', 'L'],
    accents: [2, 3, 6, 7, 10, 11, 14, 15],
    baseBpm: 60,
    videoClassName: 'w-full h-full block object-cover scale-[1.02] grayscale',
    containerClassName: 'relative w-full max-w-lg mx-auto overflow-hidden rounded-xl bg-black flex items-center justify-center aspect-[16/5] sm:aspect-[16/4]',
  },
  {
    id: 'paradiddle-parte-8',
    name: 'Paradiddle Single 08',
    videoUrl: 'https://www.dropbox.com/scl/fi/d2tsc1fvratrk2ij7049c/paradiddles-parte8.mp4?rlkey=mnq1bnzymxox5o519ihxvl7m7&st=l22azoe1&raw=1',
    mxlUrl: 'https://www.dropbox.com/scl/fi/6eo3j1glw6y98epkk0fxr/single-paradiddle-acento8.mxl?rlkey=7xhly75ppj5i67pcv8dy3u2b2&st=ssi1sgu8&raw=1',
    audioUrl: 'https://www.dropbox.com/scl/fi/l55yu423d71hg1296e4do/caixa-forte.wav?rlkey=b9exw7lwysbp58kzq4ulogoyj&st=ix7cey3d&raw=1',
    sticking: ['R', 'L', 'R', 'R', 'L', 'R', 'L', 'L', 'R', 'L', 'R', 'R', 'L', 'R', 'L', 'L'],
    accents: [0, 3, 4, 7, 8, 11, 12, 15],
    baseBpm: 60,
    videoClassName: 'w-full h-full block object-cover scale-[1.02] grayscale',
    containerClassName: 'relative w-full max-w-lg mx-auto overflow-hidden rounded-xl bg-black flex items-center justify-center aspect-[16/5] sm:aspect-[16/4]',
  },
  {
    id: 'paradiddle-parte-9',
    name: 'Paradiddle Single 09',
    videoUrl: 'https://www.dropbox.com/scl/fi/p88aui1c8ba8xkr87rnia/paraddidles-parte9.mp4?rlkey=ue47h2u3wpa6g5mnkyyazim8k&st=0t18743o&raw=1',
    mxlUrl: 'https://www.dropbox.com/scl/fi/k92gnh8oynd2zbkqf29br/single-paradiddle-acento9.mxl?rlkey=afue2ja9heigmimy52rbc71wf&st=46zd6mgs&raw=1',
    audioUrl: 'https://www.dropbox.com/scl/fi/l55yu423d71hg1296e4do/caixa-forte.wav?rlkey=b9exw7lwysbp58kzq4ulogoyj&st=ix7cey3d&raw=1',
    sticking: ['R', 'L', 'R', 'R', 'L', 'R', 'L', 'L', 'R', 'L', 'R', 'R', 'L', 'R', 'L', 'L'],
    accents: [0, 2, 4, 6, 8, 10, 12, 14],
    baseBpm: 60,
    videoClassName: 'w-full h-full block object-cover scale-[1.02] grayscale',
    containerClassName: 'relative w-full max-w-lg mx-auto overflow-hidden rounded-xl bg-black flex items-center justify-center aspect-[16/5] sm:aspect-[16/4]',
  },
  {
    id: 'paradiddle-parte-10',
    name: 'Paradiddle Single 10',
    videoUrl: 'https://www.dropbox.com/scl/fi/3hoglej86mvoansjaidnu/paradiddles-parte10.mp4?rlkey=v1qdurppwmdod7eg4xnwb589p&st=zyu2dzjn&raw=1',
    mxlUrl: 'https://www.dropbox.com/scl/fi/fvwqdry8yj18lcjwwxwp6/single-paradiddle-acento10.mxl?rlkey=esuqe7jy5c5m5a11705v7s5yy&st=0zrvtm5r&raw=1',
    audioUrl: 'https://www.dropbox.com/scl/fi/l55yu423d71hg1296e4do/caixa-forte.wav?rlkey=b9exw7lwysbp58kzq4ulogoyj&st=ix7cey3d&raw=1',
    sticking: ['R', 'L', 'R', 'R', 'L', 'R', 'L', 'L', 'R', 'L', 'R', 'R', 'L', 'R', 'L', 'L'],
    accents: [1, 3, 5, 7, 9, 11, 13, 15],
    baseBpm: 60,
    videoClassName: 'w-full h-full block object-cover scale-[1.02] grayscale',
    containerClassName: 'relative w-full max-w-lg mx-auto overflow-hidden rounded-xl bg-black flex items-center justify-center aspect-[16/5] sm:aspect-[16/4]',
  },
  {
    id: 'paradiddle-parte-11',
    name: 'Paradiddle Single 11',
    videoUrl: 'https://www.dropbox.com/scl/fi/y6lyc1lw0cs1xaajwddhb/paradiddles-parte11.mp4?rlkey=2yrc4ifcku9agjwmfukzqwzbe&st=6lfmk9dg&raw=1',
    mxlUrl: 'https://www.dropbox.com/scl/fi/dc9fs846qvq8e0206le7j/single-paradiddle-acento11.mxl?rlkey=u66r5mqsuwm6nk3ta9drngcl5&st=nfca4pd1&raw=1',
    audioUrl: 'https://www.dropbox.com/scl/fi/l55yu423d71hg1296e4do/caixa-forte.wav?rlkey=b9exw7lwysbp58kzq4ulogoyj&st=ix7cey3d&raw=1',
    sticking: ['R', 'L', 'R', 'R', 'L', 'R', 'L', 'L', 'R', 'L', 'R', 'R', 'L', 'R', 'L', 'L'],
    accents: [0, 1, 2, 4, 5, 6, 8, 9, 10, 12, 13, 14],
    baseBpm: 60,
    videoClassName: 'w-full h-full block object-cover scale-[1.02] grayscale',
    containerClassName: 'relative w-full max-w-lg mx-auto overflow-hidden rounded-xl bg-black flex items-center justify-center aspect-[16/5] sm:aspect-[16/4]',
  },
  {
    id: 'paradiddle-parte-12',
    name: 'Paradiddle Single 12',
    videoUrl: 'https://www.dropbox.com/scl/fi/nyigeoik2fqsgch3q9i4r/paradiddles-parte12.mp4?rlkey=crhc1y7nxte569duuuiwm5fwe&st=9ug0ta6p&raw=1',
    mxlUrl: 'https://www.dropbox.com/scl/fi/eiycjhnh875jtbwa2pnkt/single-paradiddle-acento12.mxl?rlkey=7t4ct0k5njjldffoy6edo9f3y&st=q3hnplnv&raw=1',
    audioUrl: 'https://www.dropbox.com/scl/fi/l55yu423d71hg1296e4do/caixa-forte.wav?rlkey=b9exw7lwysbp58kzq4ulogoyj&st=ix7cey3d&raw=1',
    sticking: ['R', 'L', 'R', 'R', 'L', 'R', 'L', 'L', 'R', 'L', 'R', 'R', 'L', 'R', 'L', 'L'],
    accents: [1, 2, 3, 5, 6, 7, 9, 10, 11, 13, 14, 15],
    baseBpm: 60,
    videoClassName: 'w-full h-full block object-cover scale-[1.02] grayscale',
    containerClassName: 'relative w-full max-w-lg mx-auto overflow-hidden rounded-xl bg-black flex items-center justify-center aspect-[16/5] sm:aspect-[16/4]',
  },
  {
    id: 'paradiddle-parte-13',
    name: 'Paradiddle Single 13',
    videoUrl: 'https://www.dropbox.com/scl/fi/mg7vbrgy4o9jk5caqmaf4/paradiddles-parte13.mp4?rlkey=zjujhgcqmq9alsnb1umjyfw76&st=wq4w7jni&raw=1',
    mxlUrl: 'https://www.dropbox.com/scl/fi/ot9hhs8cag0e0x6yz4y9c/single-paradiddle-acento13.mxl?rlkey=ex3jms9157nd751fdncmw9fef&st=pdutz362&raw=1',
    audioUrl: 'https://www.dropbox.com/scl/fi/l55yu423d71hg1296e4do/caixa-forte.wav?rlkey=b9exw7lwysbp58kzq4ulogoyj&st=ix7cey3d&raw=1',
    sticking: ['R', 'L', 'R', 'R', 'L', 'R', 'L', 'L', 'R', 'L', 'R', 'R', 'L', 'R', 'L', 'L'],
    accents: [0, 2, 3, 4, 6, 7, 8, 10, 11, 12, 14, 15],
    baseBpm: 60,
    videoClassName: 'w-full h-full block object-cover scale-[1.02] grayscale',
    containerClassName: 'relative w-full max-w-lg mx-auto overflow-hidden rounded-xl bg-black flex items-center justify-center aspect-[16/5] sm:aspect-[16/4]',
  },
  {
    id: 'paradiddle-parte-14',
    name: 'Paradiddle Single 14',
    videoUrl: 'https://www.dropbox.com/scl/fi/6sj3jrpbvcc9zcfzodl6d/paradiddles-parte14.mp4?rlkey=4heaxsnua5jlt0l20exyr4dzs&st=aqcpwndo&raw=1',
    mxlUrl: 'https://www.dropbox.com/scl/fi/7to8po2kjag6xafoafwkm/single-paradiddle-acento14.mxl?rlkey=4xsz0p9sskfb9mio1z0218a8r&st=pmn9amjn&raw=1',
    audioUrl: 'https://www.dropbox.com/scl/fi/l55yu423d71hg1296e4do/caixa-forte.wav?rlkey=b9exw7lwysbp58kzq4ulogoyj&st=ix7cey3d&raw=1',
    sticking: ['R', 'L', 'R', 'R', 'L', 'R', 'L', 'L', 'R', 'L', 'R', 'R', 'L', 'R', 'L', 'L'],
    accents: [0, 1, 3, 4, 5, 7, 8, 9, 11, 12, 13, 15],
    baseBpm: 60,
    videoClassName: 'w-full h-full block object-cover scale-[1.02] grayscale',
    containerClassName: 'relative w-full max-w-lg mx-auto overflow-hidden rounded-xl bg-black flex items-center justify-center aspect-[16/5] sm:aspect-[16/4]',
  },
  {
    id: 'paradiddle-parte-15',
    name: 'Paradiddle Single 15',
    mxlUrl: 'https://www.dropbox.com/scl/fi/06frw4idhq8t8a0tpfhyt/single-paradiddle-acento15.mxl?rlkey=acnpiou7phulp7v2uieg6tdb8&st=ja3q6x6a&raw=1',
    audioUrl: 'https://www.dropbox.com/scl/fi/l55yu423d71hg1296e4do/caixa-forte.wav?rlkey=b9exw7lwysbp58kzq4ulogoyj&st=ix7cey3d&raw=1',
    sticking: ['R', 'L', 'R', 'R', 'L', 'R', 'L', 'L', 'R', 'L', 'R', 'R', 'L', 'R', 'L', 'L'],
    accents: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15],
    baseBpm: 60,
    videoClassName: 'w-full h-full block object-cover scale-[1.02] grayscale',
    containerClassName: 'relative w-full max-w-lg mx-auto overflow-hidden rounded-xl bg-black flex items-center justify-center aspect-[16/5] sm:aspect-[16/4]',
  }
];

const INWARD_PARADIDDLES: Rudiment[] = [
  {
    id: 'inward-paradiddle-01',
    name: 'Inward Paradiddle 01',
    mxlUrl: '/inward-paradiddle/inward01.mxl',
    audioUrl: '/inward-paradiddle/caixa-forte.wav',
    sticking: ['R', 'L', 'L', 'R', 'L', 'R', 'R', 'L', 'R', 'L', 'L', 'R', 'L', 'R', 'R', 'L'],
    accents: [0, 4, 8, 12],
    baseBpm: 60,
  },
  {
    id: 'inward-paradiddle-02',
    name: 'Inward Paradiddle 02',
    mxlUrl: '/inward-paradiddle/inward02.mxl',
    audioUrl: '/inward-paradiddle/caixa-forte.wav',
    sticking: ['R', 'L', 'L', 'R', 'L', 'R', 'R', 'L', 'R', 'L', 'L', 'R', 'L', 'R', 'R', 'L'],
    accents: [1, 5, 9, 13],
    baseBpm: 60,
  },
  {
    id: 'inward-paradiddle-03',
    name: 'Inward Paradiddle 03',
    mxlUrl: '/inward-paradiddle/inward03.mxl',
    audioUrl: '/inward-paradiddle/caixa-forte.wav',
    sticking: ['R', 'L', 'L', 'R', 'L', 'R', 'R', 'L', 'R', 'L', 'L', 'R', 'L', 'R', 'R', 'L'],
    accents: [2, 6, 10, 14],
    baseBpm: 60,
  },
  {
    id: 'inward-paradiddle-04',
    name: 'Inward Paradiddle 04',
    mxlUrl: '/inward-paradiddle/inward04.mxl',
    audioUrl: '/inward-paradiddle/caixa-forte.wav',
    sticking: ['R', 'L', 'L', 'R', 'L', 'R', 'R', 'L', 'R', 'L', 'L', 'R', 'L', 'R', 'R', 'L'],
    accents: [3, 7, 11, 15],
    baseBpm: 60,
  },
  {
    id: 'inward-paradiddle-05',
    name: 'Inward Paradiddle 05',
    mxlUrl: '/inward-paradiddle/inward05.mxl',
    audioUrl: '/inward-paradiddle/caixa-forte.wav',
    sticking: ['R', 'L', 'L', 'R', 'L', 'R', 'R', 'L', 'R', 'L', 'L', 'R', 'L', 'R', 'R', 'L'],
    accents: [0, 1, 4, 5, 8, 9, 12, 13],
    baseBpm: 60,
  },
  {
    id: 'inward-paradiddle-06',
    name: 'Inward Paradiddle 06',
    mxlUrl: '/inward-paradiddle/inward06.mxl',
    audioUrl: '/inward-paradiddle/caixa-forte.wav',
    sticking: ['R', 'L', 'L', 'R', 'L', 'R', 'R', 'L', 'R', 'L', 'L', 'R', 'L', 'R', 'R', 'L'],
    accents: [1, 2, 5, 6, 9, 10, 13, 14],
    baseBpm: 60,
  },
  {
    id: 'inward-paradiddle-07',
    name: 'Inward Paradiddle 07',
    mxlUrl: '/inward-paradiddle/inward07.mxl',
    audioUrl: '/inward-paradiddle/caixa-forte.wav',
    sticking: ['R', 'L', 'L', 'R', 'L', 'R', 'R', 'L', 'R', 'L', 'L', 'R', 'L', 'R', 'R', 'L'],
    accents: [2, 3, 6, 7, 10, 11, 14, 15],
    baseBpm: 60,
  },
  {
    id: 'inward-paradiddle-08',
    name: 'Inward Paradiddle 08',
    mxlUrl: '/inward-paradiddle/inward08.mxl',
    audioUrl: '/inward-paradiddle/caixa-forte.wav',
    sticking: ['R', 'L', 'L', 'R', 'L', 'R', 'R', 'L', 'R', 'L', 'L', 'R', 'L', 'R', 'R', 'L'],
    accents: [0, 3, 4, 7, 8, 11, 12, 15],
    baseBpm: 60,
  },
  {
    id: 'inward-paradiddle-09',
    name: 'Inward Paradiddle 09',
    mxlUrl: '/inward-paradiddle/inward09.mxl',
    audioUrl: '/inward-paradiddle/caixa-forte.wav',
    sticking: ['R', 'L', 'L', 'R', 'L', 'R', 'R', 'L', 'R', 'L', 'L', 'R', 'L', 'R', 'R', 'L'],
    accents: [0, 2, 4, 6, 8, 10, 12, 14],
    baseBpm: 60,
  }
];

const ALL_STUDIES = [...RUDIMENTS, ...POLYRHYTHMS, ...READING, ...PARADIDDLES];

interface RudimentsViewProps {
  engine?: MetronomeEngine | null;
  config?: MetronomeConfig;
  setConfig?: React.Dispatch<React.SetStateAction<MetronomeConfig>>;
  isMetronomePlaying?: boolean;
  setIsMetronomePlaying?: (playing: boolean) => void;
  onNavigateToMetronome?: () => void;
  userPlan?: 'standard' | 'pro';
  unlockedFeatures?: string[];
  userEmail?: string;
  onHideBottomNavChange?: (hide: boolean) => void;
}

export default function RudimentsView({
  engine,
  config,
  setConfig,
  isMetronomePlaying = false,
  setIsMetronomePlaying,
  onNavigateToMetronome,
  userPlan = 'standard',
  unlockedFeatures = [],
  onHideBottomNavChange,
}: RudimentsViewProps = {}) {
  const PRO_CHECKOUT_URL =
    (import.meta as any).env?.VITE_PRO_CHECKOUT_URL ||
    'https://payfast.greenn.com.br/7cnw73j';
  const isAnnualPro = userPlan === 'pro';
  const hasAnnualAccess = (featureKey?: string) =>
    isAnnualPro || (featureKey ? unlockedFeatures.includes(featureKey) : false);
  const [activeCategory, setActiveCategory] = useState<'rudiments' | 'warmup' | 'polyrhythms' | 'reading' | 'samba-endurance' | 'endurance' | 'paradiddles' | 'inward-paradiddles' | 'wilcoxon' | 'score-creator' | 'play-along' | 'pozzoli-library' | 'pozzoli-memory' | 'pozzoli-streak' | 'echo-playing' | 'favorites' | 'schedules' | 'goals'>('rudiments');
  const [acousticKit, setAcousticKit] = useState<AcousticStudyKitId>(() => getActiveAcousticKit());
  const [isKitMenuOpen, setIsKitMenuOpen] = useState(false);

  useEffect(() => {
    onHideBottomNavChange?.(activeCategory === 'wilcoxon');
    return () => onHideBottomNavChange?.(false);
  }, [activeCategory, onHideBottomNavChange]);
  const [enduranceStudyNumber, setEnduranceStudyNumber] = useState<number>(1);
  const [enduranceTrigger, setEnduranceTrigger] = useState<{
    seq: number;
    studyNumber?: number;
    targetBpm?: number;
    play: boolean;
  } | null>(null);
  const [sambaEnduranceStudyNumber, setSambaEnduranceStudyNumber] = useState<number>(1);
  const [sambaEnduranceTrigger, setSambaEnduranceTrigger] = useState<{
    seq: number;
    studyNumber?: number;
    targetBpm?: number;
    play: boolean;
  } | null>(null);

  const [countdown, setCountdown] = useState<number | null>(null);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [selectedRudimentId, setSelectedRudimentId] = useState<string>(RUDIMENTS[0].id);
  const [selectedProlongedRudiment, setSelectedProlongedRudiment] = useState<Rudiment | null>(null);
  const [expandedScheduleId, setExpandedScheduleId] = useState<string | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [playbackRates, setPlaybackRates] = useState<Record<string, number>>({});
  const [videoLoadingStates, setVideoLoadingStates] = useState<Record<string, boolean>>({});

  const [endedVideoIds, setEndedVideoIds] = useState<Record<string, boolean>>({});
  const [loopStates, setLoopStates] = useState<Record<string, boolean>>({});
  const [loopStartTimes, setLoopStartTimes] = useState<Record<string, number>>({});
  const [hasPassedCountIn, setHasPassedCountIn] = useState<Record<string, boolean>>({});

  const getActiveVideoSrc = (rudiment: Rudiment): string => {
    const isLoopEnabled = loopStates[rudiment.id] ?? false;
    if (isLoopEnabled && rudiment.loopVideoUrl) {
      return playableUrls[`${rudiment.id}_loop`] || normalizeAudioUrl(rudiment.loopVideoUrl);
    }
    return playableUrls[rudiment.id] || normalizeAudioUrl(rudiment.videoUrl || '');
  };

  const toggleLoopState = (id: string) => {
    setLoopStates(prev => {
      const isCurrentlyActive = prev[id] ?? true;
      const nextActive = !isCurrentlyActive;
      const rudiment = ALL_STUDIES.find(r => r.id === id);
      if (rudiment) {
        const videoEl = document.getElementById(`video-${id}`) as HTMLVideoElement;
        if (videoEl) {
          const targetUrl = nextActive && rudiment.loopVideoUrl
            ? (playableUrls[`${id}_loop`] || normalizeAudioUrl(rudiment.loopVideoUrl))
            : (playableUrls[id] || normalizeAudioUrl(rudiment.videoUrl || ''));

          if (videoEl.src !== targetUrl) {
            const wasPlaying = !videoEl.paused;
            videoEl.src = targetUrl;
            videoEl.load();
            videoEl.currentTime = 0;
            if (wasPlaying) {
              videoEl.play().catch(console.error);
            }
          }
        }
      }
      return { ...prev, [id]: nextActive };
    });
  };

  const getExerciseLoopStartTime = (rudiment: Rudiment): number => {
    if (loopStartTimes[rudiment.id] !== undefined) {
      return loopStartTimes[rudiment.id];
    }
    return rudiment.loopStart ?? rudiment.countInDuration ?? 0;
  };

  const getExerciseLoopEndTime = (rudiment: Rudiment, duration: number): number => {
    if (rudiment.loopEnd !== undefined && rudiment.loopEnd > 0) {
      return rudiment.loopEnd;
    }
    return duration > 0 ? duration - 0.2 : Infinity;
  };

  const handleVideoEnded = async (video: HTMLVideoElement, rudiment: Rudiment) => {
    const isLoopEnabled = loopStates[rudiment.id] ?? false;
    const loopStartTime = getExerciseLoopStartTime(rudiment);
    const loopEndTime = getExerciseLoopEndTime(rudiment, video.duration);

    console.log(`[LOOP] handleVideoEnded triggered for ${rudiment.name}`);
    console.log(`[LOOP] enabled:`, isLoopEnabled);
    console.log(`[LOOP] currentTime:`, video.currentTime);
    console.log(`[LOOP] duration:`, video.duration);
    console.log(`[LOOP] loopStartTime:`, loopStartTime);
    console.log(`[LOOP] loopEndTime:`, loopEndTime);
    console.log(`[LOOP] video readyState:`, video.readyState);
    console.log(`[LOOP] seeking:`, video.seeking);
    console.log(`[LOOP] ended:`, video.ended);

    if (!isLoopEnabled || loopStartTime === null) {
      if (activeId === rudiment.id) setIsPlaying(false);
      setEndedVideoIds(prev => ({ ...prev, [rudiment.id]: true }));
      video.currentTime = 0;
      return;
    }

    const requestedSeek = loopStartTime;
    video.currentTime = requestedSeek;
    console.log(`[LOOP] SEEK TEST requested: ${requestedSeek} actual: ${video.currentTime}`);

    try {
      await video.play();
    } catch (error) {
      console.error("[LOOP] Erro ao reiniciar:", error);
    }
  };

  const [favoriteStudies, setFavoriteStudies] = useState<string[]>(() => {
    try {
      const saved = safeStorage.getItem('favoriteStudies');
      return saved ? JSON.parse(saved) : [];
    } catch (e) {
      return [];
    }
  });

  const hasHydratedStudyCloudRef = useRef(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetchUserStudyState();
        if (cancelled || !res) {
          hasHydratedStudyCloudRef.current = true;
          return;
        }
        const cloud = res.state;
        const patchToUpload: Record<string, unknown> = {};

        // 1. Favorite studies
        const cloudFavs = Array.isArray(cloud?.favorite_studies)
          ? cloud.favorite_studies.filter((x): x is string => typeof x === 'string')
          : [];
        const localFavRaw = safeStorage.getItem('favoriteStudies');
        const localFavs: string[] = localFavRaw ? JSON.parse(localFavRaw) : [];
        const favSynced = safeStorage.getItem('favoriteStudiesSynced') === '1';

        if (!favSynced) {
          const mergedFavs = Array.from(new Set([...cloudFavs, ...localFavs]));
          safeStorage.setItem('favoriteStudies', JSON.stringify(mergedFavs));
          safeStorage.setItem('favoriteStudiesSynced', '1');
          if (!cancelled) setFavoriteStudies(mergedFavs);
          if (mergedFavs.length !== cloudFavs.length || mergedFavs.some((id, i) => id !== cloudFavs[i])) {
            patchToUpload.favorite_studies = mergedFavs;
          }
        } else if (cloudFavs.length > 0 && localFavs.length === 0) {
          safeStorage.setItem('favoriteStudies', JSON.stringify(cloudFavs));
          if (!cancelled) setFavoriteStudies(cloudFavs);
        } else if (cloudFavs.length === 0 && localFavs.length > 0) {
          patchToUpload.favorite_studies = localFavs;
        }

        // 2. Studied exercises
        const cloudStudied = Array.isArray(cloud?.studied_exercises)
          ? cloud.studied_exercises.filter((x): x is string => typeof x === 'string')
          : [];
        const localStudiedRaw = safeStorage.getItem('studiedExercises');
        const localStudied: string[] = localStudiedRaw ? JSON.parse(localStudiedRaw) : [];
        const mergedStudied = Array.from(new Set([...cloudStudied, ...localStudied]));
        if (mergedStudied.length > 0) {
          safeStorage.setItem('studiedExercises', JSON.stringify(mergedStudied));
          if (!cancelled) setStudiedExercises(mergedStudied);
          if (mergedStudied.length !== cloudStudied.length) {
            patchToUpload.studied_exercises = mergedStudied;
          }
        }

        // 3. Custom schedules
        const cloudSchedules = Array.isArray(cloud?.custom_schedules)
          ? (cloud.custom_schedules as Schedule[])
          : [];
        const localSchedRaw = safeStorage.getItem('customSchedules');
        const localSchedules: Schedule[] = localSchedRaw ? JSON.parse(localSchedRaw) : [];
        if (cloudSchedules.length > 0 && localSchedules.length === 0) {
          safeStorage.setItem('customSchedules', JSON.stringify(cloudSchedules));
          if (!cancelled) setCustomSchedules(cloudSchedules);
        } else if (localSchedules.length > 0 && cloudSchedules.length === 0) {
          patchToUpload.custom_schedules = localSchedules;
        }

        // 4. Completed schedule items
        const cloudComp = Array.isArray(cloud?.completed_schedule_items)
          ? cloud.completed_schedule_items.filter((x): x is string => typeof x === 'string')
          : [];
        const localCompRaw = safeStorage.getItem('completedScheduleItems');
        const localComp: string[] = localCompRaw ? JSON.parse(localCompRaw) : [];
        const mergedComp = Array.from(new Set([...cloudComp, ...localComp]));
        if (mergedComp.length > 0) {
          safeStorage.setItem('completedScheduleItems', JSON.stringify(mergedComp));
          if (!cancelled) setCompletedScheduleItems(mergedComp);
          if (mergedComp.length !== cloudComp.length) {
            patchToUpload.completed_schedule_items = mergedComp;
          }
        }

        if (Object.keys(patchToUpload).length > 0) {
          await saveUserStudyStatePatch(patchToUpload);
        }
      } catch {
        // Offline / ignore
      } finally {
        hasHydratedStudyCloudRef.current = true;
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const toggleFavorite = (id: string) => {
    setFavoriteStudies(prev => {
      const newFavs = prev.includes(id) ? prev.filter(p => p !== id) : [...prev, id];
      safeStorage.setItem('favoriteStudies', JSON.stringify(newFavs));
      safeStorage.setItem('favoriteStudiesSynced', '1');
      void saveUserStudyStatePatch({ favorite_studies: newFavs });
      return newFavs;
    });
  };

  useEffect(() => {
    if (activeCategory === 'favorites') {
      if (favoriteStudies.length === 0) {
        setSelectedRudimentId('');
      } else if (!favoriteStudies.includes(selectedRudimentId)) {
        setSelectedRudimentId(favoriteStudies[0]);
      }
    }
  }, [favoriteStudies, activeCategory, selectedRudimentId]);

  const [customSchedules, setCustomSchedules] = useState<Schedule[]>(() => {
    try {
      const saved = safeStorage.getItem('customSchedules');
      return saved ? JSON.parse(saved) : [];
    } catch (e) {
      return [];
    }
  });
  const [isCreatingSchedule, setIsCreatingSchedule] = useState(false);
  const [formData, setFormData] = useState<Schedule>({ id: '', title: '', level: '', totalDuration: '', items: [] });
  const [formError, setFormError] = useState('');
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [completedScheduleItems, setCompletedScheduleItems] = useState<string[]>(() => {
    try {
      const saved = safeStorage.getItem('completedScheduleItems');
      return saved ? JSON.parse(saved) : [];
    } catch (e) {
      return [];
    }
  });

  useEffect(() => {
    safeStorage.setItem('completedScheduleItems', JSON.stringify(completedScheduleItems));
    if (hasHydratedStudyCloudRef.current) {
      void saveUserStudyStatePatch({ completed_schedule_items: completedScheduleItems });
    }
  }, [completedScheduleItems]);

  const toggleScheduleItemCompletion = (scheduleId: string, itemIndex: number) => {
    const itemKey = `${scheduleId}-${itemIndex}`;
    setCompletedScheduleItems(prev =>
      prev.includes(itemKey)
        ? prev.filter(key => key !== itemKey)
        : [...prev, itemKey]
    );
  };

  const [studiedExercises, setStudiedExercises] = useState<string[]>(() => {
    try {
      const saved = safeStorage.getItem('studiedExercises');
      return saved ? JSON.parse(saved) : [];
    } catch (e) {
      return [];
    }
  });

  const [isLoadingVideo, setIsLoadingVideo] = useState(false);

  const adjustTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const adjustIntervalRef = useRef<NodeJS.Timeout | null>(null);

  const stopAdjusting = () => {
    if (adjustTimeoutRef.current) clearTimeout(adjustTimeoutRef.current);
    if (adjustIntervalRef.current) clearInterval(adjustIntervalRef.current);
  };

  useEffect(() => {
    const handleGlobalUp = () => stopAdjusting();
    window.addEventListener('pointerup', handleGlobalUp);
    window.addEventListener('mouseup', handleGlobalUp);
    window.addEventListener('touchend', handleGlobalUp);
    window.addEventListener('touchcancel', handleGlobalUp);

    return () => {
      stopAdjusting();
      window.removeEventListener('pointerup', handleGlobalUp);
      window.removeEventListener('mouseup', handleGlobalUp);
      window.removeEventListener('touchend', handleGlobalUp);
      window.removeEventListener('touchcancel', handleGlobalUp);
    };
  }, []);

  const handleAdjustBpm = (rudiment: Rudiment, direction: 'increase' | 'decrease', currentBaseBpm: number) => {
    stopAdjusting();
    const doAdjust = () => {
      setPlaybackRates(prev => {
        const currentRate = prev[rudiment.id] || 1;
        const currentBpm = Math.round(currentBaseBpm * currentRate);
        const newBpm = direction === 'increase'
          ? Math.min(240, currentBpm + 1)
          : Math.max(40, currentBpm - 1);

        if (currentBpm === newBpm) return prev;

        const newRate = newBpm / currentBaseBpm;

        if (engine) {
          engine.setConfig({ bpm: newBpm, subdivision: 1 });
          if (setConfig) setConfig(p => ({ ...p, bpm: newBpm, subdivision: 1 }));
        }

        return { ...prev, [rudiment.id]: newRate };
      });
    };

    doAdjust();

    adjustTimeoutRef.current = setTimeout(() => {
      adjustIntervalRef.current = setInterval(() => {
        doAdjust();
      }, 100);
    }, 400);
  };

  const handleToggleMetronome = (targetBpm: number) => {
    if (engine) {
      engine.setConfig({ bpm: targetBpm, accents: [], subdivision: 1 });
      if (setConfig) setConfig(p => ({ ...p, bpm: targetBpm, accents: [], subdivision: 1 }));

      if (isMetronomePlaying || engine.getIsPlaying()) {
        engine.stop();
        if (setIsMetronomePlaying) setIsMetronomePlaying(false);
      } else {
        document.querySelectorAll('video').forEach(v => {
          v.pause();
          v.currentTime = 0;
        });
        if (audioRef.current) audioRef.current.pause();
        setIsPlaying(false);

        engine.unlockAudioContext();
        engine.setSmartFeatures({ readingMode: { ...engine.smartFeatures.readingMode, enabled: false } });
        engine.start();
        if (setIsMetronomePlaying) setIsMetronomePlaying(true);
      }
    } else if (onNavigateToMetronome) {
      onNavigateToMetronome();
    }
  };

  useEffect(() => {
    if (selectedRudimentId) {
      const rudiment = ALL_STUDIES.find(r => r.id === selectedRudimentId);
      if (rudiment) {
        const videoEl = document.getElementById(`video-${rudiment.id}`) as HTMLVideoElement;
        const time = videoEl ? videoEl.currentTime : (activeId === rudiment.id ? currentTime : (endedVideoIds[rudiment.id] ? Infinity : 0));
        const baseBpm = getCurrentBaseBpm(rudiment, time);
        const currentRate = playbackRates[rudiment.id] || 1;
        const targetBpm = Math.round(baseBpm * currentRate);
        if (engine && (isMetronomePlaying || engine.getIsPlaying())) {
          engine.setConfig({ bpm: targetBpm, subdivision: 1 });
          if (setConfig) setConfig(p => ({ ...p, bpm: targetBpm, subdivision: 1 }));
        }
      }
    }
  }, [selectedRudimentId, playbackRates, engine, isMetronomePlaying, setConfig]);


  useEffect(() => {
    setIsLoadingVideo(true);
    const timer = setTimeout(() => {
      setIsLoadingVideo(false);
    }, 4000);
    return () => clearTimeout(timer);
  }, [selectedRudimentId, activeCategory]);

  const toggleStudied = (id: string) => {
    setStudiedExercises(prev => {
      const newStudied = prev.includes(id) ? prev.filter(p => p !== id) : [...prev, id];
      safeStorage.setItem('studiedExercises', JSON.stringify(newStudied));
      void saveUserStudyStatePatch({ studied_exercises: newStudied });
      return newStudied;
    });
  };

  // Offline download states for all study categories
  const [downloadedIds, setDownloadedIds] = useState<Set<string>>(new Set());
  const [downloadProgress, setDownloadProgress] = useState<Record<string, number>>({});
  const [playableUrls, setPlayableUrls] = useState<Record<string, string>>({});

  useEffect(() => {
    getAllDownloadedAudioIds().then(ids => {
      setDownloadedIds(new Set(ids));
    });
  }, []);

  useEffect(() => {
    let isMounted = true;
    async function updatePlayableMap() {
      const map: Record<string, string> = {};
      for (const rudiment of ALL_STUDIES) {
        const mediaUrl = rudiment.videoUrl || rudiment.audioUrl;
        if (mediaUrl) {
          if (downloadedIds.has(rudiment.id)) {
            const blobUrl = await getPlayableAudioUrl(rudiment.id, mediaUrl);
            map[rudiment.id] = blobUrl;
          } else {
            map[rudiment.id] = normalizeAudioUrl(mediaUrl);
          }
        }
        if (rudiment.loopVideoUrl) {
          map[`${rudiment.id}_loop`] = normalizeAudioUrl(rudiment.loopVideoUrl);
        }
      }
      if (isMounted) setPlayableUrls(map);
    }
    updatePlayableMap();
    return () => { isMounted = false; };
  }, [downloadedIds]);


  const handleToggleMediaDownload = async (rudiment: Rudiment) => {
    const mediaUrl = rudiment.videoUrl || rudiment.audioUrl;
    if (!mediaUrl) return;

    const isDownloaded = downloadedIds.has(rudiment.id);
    if (isDownloaded) {
      const ok = await removeOfflineAudio(rudiment.id);
      if (ok) {
        setDownloadedIds(prev => {
          const next = new Set(prev);
          next.delete(rudiment.id);
          return next;
        });
      }
    } else {
      setDownloadProgress(prev => ({ ...prev, [rudiment.id]: 1 }));
      const success = await saveAudioOffline(rudiment.id, mediaUrl, rudiment.name, (prog) => {
        setDownloadProgress(prev => ({ ...prev, [rudiment.id]: prog }));
      });
      setDownloadProgress(prev => {
        const next = { ...prev };
        delete next[rudiment.id];
        return next;
      });
      if (success) {
        setDownloadedIds(prev => new Set(prev).add(rudiment.id));
      } else {
        alert('Não foi possível baixar o arquivo para uso offline. Verifique a conexão.');
      }
    }
  };

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const countdownTimerRef = useRef<NodeJS.Timeout | null>(null);

  const stopAllPlayback = () => {
    if (countdownTimerRef.current) {
      clearInterval(countdownTimerRef.current);
      countdownTimerRef.current = null;
    }
    setCountdown(null);
    setIsPlaying(false);
    setActiveId(null);

    if (engine && (isMetronomePlaying || engine.getIsPlaying())) {
      engine.stop();
      if (setIsMetronomePlaying) setIsMetronomePlaying(false);
    }

    document.querySelectorAll('video').forEach(v => {
      v.pause();
      v.currentTime = 0;
    });

    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
    }
  };

  // Cleanup audio on unmount
  useEffect(() => {
    return () => {
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current.src = '';
      }
      if (countdownTimerRef.current) {
        clearInterval(countdownTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    safeStorage.setItem('customSchedules', JSON.stringify(customSchedules));
    if (hasHydratedStudyCloudRef.current) {
      void saveUserStudyStatePatch({ custom_schedules: customSchedules });
    }
  }, [customSchedules]);

  const applyMediaPitchPreservation = (el: HTMLMediaElement | null) => {
    if (!el) return;
    // @ts-ignore
    el.preservesPitch = true;
    // @ts-ignore
    if (el.mozPreservesPitch !== undefined) el.mozPreservesPitch = true;
    // @ts-ignore
    if (el.webkitPreservesPitch !== undefined) el.webkitPreservesPitch = true;
  };

  // Update playback rate when it changes
  useEffect(() => {
    if (activeId) {
      const rudiment = ALL_STUDIES.find(r => r.id === activeId);
      const rate = playbackRates[activeId] || 1;
      if (rudiment?.videoUrl) {
        const videoEl = document.getElementById(`video-${activeId}`) as HTMLVideoElement;
        if (videoEl) {
          videoEl.playbackRate = rate;
          applyMediaPitchPreservation(videoEl);
        }
      } else if (audioRef.current) {
        audioRef.current.playbackRate = rate;
        applyMediaPitchPreservation(audioRef.current);
      }
    }
  }, [playbackRates, activeId]);

  const handleTimeUpdate = () => {
    if (audioRef.current) {
      setCurrentTime(audioRef.current.currentTime);
    }
  };


  const handleDownloadPDF = (schedule: Schedule, e: React.MouseEvent) => {
    e.stopPropagation();
    const doc = new jsPDF();

    // Title
    doc.setFontSize(20);
    doc.text(schedule.title, 14, 22);

    // Subtitle (Level and Duration)
    doc.setFontSize(12);
    doc.setTextColor(100);
    doc.text(`Nível: ${schedule.level} | Duração Total: ${schedule.totalDuration}`, 14, 30);

    // Table Data
    const tableData = schedule.items.map((item, index) => [
      (index + 1).toString(),
      item.name,
      item.duration,
      item.description || '-'
    ]);

    autoTable(doc, {
      startY: 40,
      head: [['#', 'Exercício', 'Duração', 'Descrição']],
      body: tableData,
      theme: 'grid',
      headStyles: { fillColor: [234, 179, 8], textColor: [0, 0, 0], fontStyle: 'bold' },
      styles: { fontSize: 10, cellPadding: 4 },
      columnStyles: {
        0: { cellWidth: 10, halign: 'center' },
        1: { cellWidth: 50 },
        2: { cellWidth: 25 },
        3: { cellWidth: 'auto' }
      }
    });

    doc.save(`cronograma-${schedule.title.toLowerCase().replace(/\s+/g, '-')}.pdf`);
  };

  const handleSaveSchedule = () => {
    if (!formData.title.trim()) return setFormError('Dê um título ao cronograma');
    if (formData.items.length === 0) return setFormError('Adicione pelo menos um exercício');
    if (formData.items.some(i => !i.name.trim())) return setFormError('Preencha o nome de todos os exercícios');

    setFormError('');
    if (formData.id) {
      setCustomSchedules(prev => prev.map(s => s.id === formData.id ? formData : s));
    } else {
      setCustomSchedules(prev => [...prev, { ...formData, id: `custom-${Date.now()}` }]);
    }
    setIsCreatingSchedule(false);
  };

  const togglePlay = (rudiment: Rudiment) => {
    if (!rudiment.audioUrl && !rudiment.videoUrl) {
      alert('A mídia para este estudo ainda não foi adicionada.');
      return;
    }

    if (activeId === rudiment.id && (isPlaying || countdown !== null)) {
      if (countdownTimerRef.current) {
        clearInterval(countdownTimerRef.current);
        countdownTimerRef.current = null;
      }
      setIsPlaying(false);
      setCountdown(null);
      if (rudiment.videoUrl) {
        const videoEl = document.getElementById(`video-${rudiment.id}`) as HTMLVideoElement;
        if (videoEl) {
          videoEl.pause();
          videoEl.currentTime = 0;
        }
      } else if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current.currentTime = 0;
      }
    } else {
      setActiveId(rudiment.id);

      const needsCountdown = POLYRHYTHMS.some(p => p.id === rudiment.id) || READING.some(r => r.id === rudiment.id);

      if (needsCountdown) {
        if (rudiment.videoUrl) {
          // Prime the video synchronously to bypass Safari auto-play restrictions
          const videoEl = document.getElementById(`video-${rudiment.id}`) as HTMLVideoElement;
          if (videoEl) {
            videoEl.play().then(() => { videoEl.pause(); }).catch(() => { });
          }
        } else if (audioRef.current && rudiment.audioUrl) {
          audioRef.current.play().then(() => { audioRef.current?.pause(); }).catch(() => { });
        }
      }

      const startMedia = async () => {
        setIsPlaying(true);
        setEndedVideoIds(prev => ({ ...prev, [rudiment.id]: false }));
        if (rudiment.videoUrl) {
          audioRef.current?.pause();

          // Pause any playing videos
          document.querySelectorAll('video').forEach(v => {
            v.pause();
            v.currentTime = 0;
          });

          const videoEl = document.getElementById(`video-${rudiment.id}`) as HTMLVideoElement;
          if (videoEl) {
            const targetUrl = getActiveVideoSrc(rudiment);

            if (!videoEl.src || videoEl.src !== targetUrl) {
              videoEl.src = targetUrl;
              videoEl.load();
            }

            videoEl.currentTime = 0;

            videoEl.playbackRate = playbackRates[rudiment.id] || 1;
            applyMediaPitchPreservation(videoEl);
            const playPromise = videoEl.play();
            if (playPromise !== undefined) {
              playPromise.catch(e => {
                console.error("Video play error:", e);
                if (e.name !== 'AbortError') {
                  setIsPlaying(false);
                }
              });
            }
          }
        } else if (audioRef.current && rudiment.audioUrl) {
          // Pause any playing videos
          document.querySelectorAll('video').forEach(v => v.pause());

          const playableUrl = await getPlayableAudioUrl(rudiment.id, rudiment.audioUrl);
          audioRef.current.src = playableUrl;
          audioRef.current.playbackRate = playbackRates[rudiment.id] || 1;
          applyMediaPitchPreservation(audioRef.current);
          audioRef.current.load();

          const playPromise = audioRef.current.play();
          if (playPromise !== undefined) {
            playPromise.catch(e => {
              console.error("Audio play error:", e);
              if (e.name !== 'AbortError') {
                setIsPlaying(false);
              }
            });
          }
        }
      };

      if (needsCountdown) {
        setCountdown(4);
        let count = 4;
        countdownTimerRef.current = setInterval(() => {
          count -= 1;
          if (count > 0) {
            setCountdown(count);
          } else {
            if (countdownTimerRef.current) {
              clearInterval(countdownTimerRef.current);
              countdownTimerRef.current = null;
            }
            setCountdown(null);
            startMedia();
          }
        }, 1000);
      } else {
        startMedia();
      }
    }
  };

  return (
    <div className="absolute inset-0 flex flex-col bg-black p-4 sm:p-6 overflow-y-auto pb-32 sm:pb-40">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
        <div className="flex items-center space-x-3">
          <BookOpen className="text-yellow-500" size={28} />
          <h2 className="text-2xl font-black text-white tracking-tight">Estudos</h2>
        </div>

        <div className="relative">
          <button
            type="button"
            onClick={() => setIsKitMenuOpen((v) => !v)}
            className="inline-flex items-center gap-2 px-3 py-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-700/80 text-xs sm:text-sm font-bold text-zinc-100 transition-colors active:scale-95"
            title="Escolher kit de bateria acústica"
          >
            <Volume2 size={15} className="text-yellow-400 shrink-0" />
            <span>
              Kit de Bateria: {ACOUSTIC_STUDY_KITS.find((k) => k.id === acousticKit)?.label || 'Estúdio Maple'}
            </span>
            <ChevronDown size={15} className={`text-zinc-400 transition-transform ${isKitMenuOpen ? 'rotate-180' : ''}`} />
          </button>

          {isKitMenuOpen && (
            <>
              <div
                className="fixed inset-0 z-30"
                onClick={() => setIsKitMenuOpen(false)}
              />
              <div className="absolute right-0 mt-2 w-60 rounded-2xl bg-zinc-900 border border-zinc-700 shadow-2xl p-1.5 z-40 space-y-1">
                <div className="px-2.5 py-1 text-[10px] font-black uppercase tracking-wider text-zinc-400">
                  Kit de Bateria Acústica
                </div>
                {ACOUSTIC_STUDY_KITS.map((kit) => {
                  const selected = kit.id === acousticKit;
                  return (
                    <button
                      key={kit.id}
                      type="button"
                      onClick={async () => {
                        setAcousticKit(kit.id);
                        setActiveAcousticKit(kit.id);
                        setIsKitMenuOpen(false);
                        try {
                          const Ctx =
                            window.AudioContext ||
                            (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
                          if (Ctx) {
                            const ctx = new Ctx();
                            await preloadAcousticKitSamples(ctx, kit.id);
                            triggerRudimentAudioStep({
                              ctx,
                              val: 2,
                              accented: true,
                              stepDurationSec: 0.15,
                              clickEnabled: false,
                              isBeatStart: false,
                              isDownbeat: false,
                              snareForteBuffer: null,
                              snareLeveBuffer: null,
                            });
                          }
                        } catch {
                          // Ignore preview errors
                        }
                      }}
                      className={`w-full text-left px-3 py-2 rounded-xl flex items-center justify-between gap-2 transition-colors ${
                        selected
                          ? 'bg-yellow-500/15 border border-yellow-500/40 text-yellow-300'
                          : 'hover:bg-zinc-800 text-zinc-200 border border-transparent'
                      }`}
                    >
                      <div>
                        <div className="text-xs font-black">{kit.label}</div>
                        <div className="text-[11px] text-zinc-400">{kit.subtitle}</div>
                      </div>
                      {selected && <Check size={15} className="text-yellow-400 shrink-0" />}
                    </button>
                  );
                })}
              </div>
            </>
          )}
        </div>
      </div>

      <audio
        ref={audioRef}
        loop={true}
        onEnded={() => {
          setIsPlaying(false);
          setCurrentTime(0);
        }}
        onTimeUpdate={handleTimeUpdate}
        playsInline
        preload="auto"
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-6">
        {/* Category Select */}
        <div className="relative">
          {activeCategory === 'wilcoxon' && (
            <div className="mb-3">
              <button
                type="button"
                onClick={() => setActiveCategory('rudiments')}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-gradient-to-r from-emerald-500 to-green-500 hover:from-emerald-400 hover:to-green-400 text-zinc-950 text-xs sm:text-sm font-black shadow-[0_0_16px_rgba(16,185,129,0.35)] transition-all active:scale-95"
              >
                <ArrowLeft size={16} />
                Voltar
              </button>
            </div>
          )}
          <label htmlFor="category-select" className="block text-sm font-bold text-zinc-400 uppercase tracking-wider mb-2">
            Categoria
          </label>
          <div className="relative">
            <select
              id="category-select"
              value={activeCategory}
              onChange={(e) => {
                const newCategory = e.target.value as any;
                setActiveCategory(newCategory);
                const currentFavs = ALL_STUDIES.filter(s => favoriteStudies.includes(s.id));
                const categoryData = [
                  { id: 'rudiments', data: RUDIMENTS },
                  { id: 'polyrhythms', data: POLYRHYTHMS },
                  { id: 'reading', data: READING },
                  { id: 'paradiddles', data: PARADIDDLES },
                  { id: 'favorites', data: currentFavs },
                  { id: 'schedules', data: [] },
                  { id: 'goals', data: [] }
                ].find(c => c.id === newCategory)?.data;

                if (categoryData && categoryData.length > 0) {
                  setSelectedRudimentId(categoryData[0].id);
                } else {
                  setSelectedRudimentId('');
                }
                setIsPlaying(false);
              }}
              className="w-full bg-zinc-900 border border-zinc-800 text-white text-lg font-bold rounded-xl p-4 pr-10 focus:outline-none focus:ring-2 focus:ring-yellow-500 appearance-none"
            >
              <option value="rudiments">40 Rudimentos</option>
              <option value="warmup">Aquecimento</option>
              <option value="polyrhythms">Polirritmia</option>
              <option value="reading">Leitura Rítmica</option>
              <option value="paradiddles">Paradiddles Singles</option>
              <option value="samba-endurance" className={isAnnualPro ? 'text-white' : 'text-yellow-400 font-bold'}>{!isAnnualPro ? '👑 ' : ''}Resistência No Samba</option>
              <option value="endurance" className={isAnnualPro ? 'text-white' : 'text-yellow-400 font-bold'}>{!isAnnualPro ? '👑 ' : ''}Resistência Progressiva</option>
              <option value="inward-paradiddles" className={isAnnualPro ? 'text-white' : 'text-yellow-400 font-bold'}>{!isAnnualPro ? '👑 ' : ''}Inward Paradiddles</option>
              <option value="wilcoxon" className={isAnnualPro ? 'text-white' : 'text-yellow-400 font-bold'}>{!isAnnualPro ? '👑 ' : ''}Stick Control</option>
              <option value="score-creator" className={isAnnualPro ? 'text-white' : 'text-yellow-400 font-bold'}>{!isAnnualPro ? '👑 ' : ''}Criador de partitura (Para PC)</option>
              <option value="play-along" className={isAnnualPro ? 'text-white' : 'text-yellow-400 font-bold'}>{!isAnnualPro ? '👑 ' : ''}Play-Along IA (Sᴇᴍ ʙᴀᴛᴇʀɪᴀ)</option>
              <option value="pozzoli-library" className={isAnnualPro ? 'text-white' : 'text-yellow-400 font-bold'}>{!isAnnualPro ? '👑 ' : ''}Pozzoli Ritmico</option>
              <option value="pozzoli-memory" className={isAnnualPro ? 'text-white' : 'text-yellow-400 font-bold'}>{!isAnnualPro ? '👑 ' : ''}Mémoria Ritmica</option>
              <option value="pozzoli-streak" className={isAnnualPro ? 'text-white' : 'text-yellow-400 font-bold'}>{!isAnnualPro ? '👑 ' : ''}Desafio Ritmico</option>
              <option value="echo-playing" className={isAnnualPro ? 'text-white' : 'text-yellow-400 font-bold'}>{!isAnnualPro ? '👑 ' : ''}Eco Rítmico (Ouça e Repita)</option>
              <option value="schedules" className="text-white">📅 Cronogramas</option>
              <option value="goals" className="text-white">🎯 Metas de Treino</option>
              <option value="favorites" className="text-white">♥ Favoritos</option>
            </select>
            <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center px-4 text-zinc-400">
              <svg className="fill-current h-4 w-4" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20"><path d="M9.293 12.95l.707.707L15.657 8l-1.414-1.414L10 10.828 5.757 6.586 4.343 8z" /></svg>
            </div>
          </div>
        </div>

        {/* Study Select */}
        {activeCategory !== 'schedules' && activeCategory !== 'goals' && activeCategory !== 'rudiments' && activeCategory !== 'warmup' && activeCategory !== 'polyrhythms' && activeCategory !== 'reading' && activeCategory !== 'samba-endurance' && activeCategory !== 'endurance' && activeCategory !== 'paradiddles' && activeCategory !== 'inward-paradiddles' && activeCategory !== 'wilcoxon' && activeCategory !== 'score-creator' && activeCategory !== 'play-along' && activeCategory !== 'pozzoli-library' && activeCategory !== 'pozzoli-memory' && activeCategory !== 'pozzoli-streak' && activeCategory !== 'echo-playing' && (
          <div className="relative">
            <label htmlFor="study-select" className="block text-sm font-bold text-zinc-400 uppercase tracking-wider mb-2">
              Selecione o Estudo
            </label>
            <div className="relative">
              <select
                id="study-select"
                value={selectedRudimentId}
                onChange={(e) => setSelectedRudimentId(e.target.value)}
                className="w-full bg-zinc-900 border border-zinc-800 text-white text-lg font-bold rounded-xl p-4 pr-10 focus:outline-none focus:ring-2 focus:ring-yellow-500 appearance-none"
              >
                {activeCategory === 'favorites' && favoriteStudies.length === 0 && (
                  <option value="" disabled className="text-zinc-500">Nenhum favorito listado</option>
                )}
                {(activeCategory === 'favorites'
                  ? [
                    ...PAS_40_RUDIMENTS.filter(r => favoriteStudies.includes(r.id)).map(r => ({
                      id: r.id,
                      name: r.name,
                    })),
                    ...PARADIDDLES_SINGLES_STUDIES.filter(r => favoriteStudies.includes(r.id)).map(r => ({
                      id: r.id,
                      name: `#${r.number.toString().padStart(2, '0')} — ${r.name}`,
                    })),
                    ...INWARD_PARADIDDLES_STUDIES.filter(r => favoriteStudies.includes(r.id)).map(r => ({
                      id: r.id,
                      name: `#${r.number.toString().padStart(2, '0')} — ${r.name}`,
                    })),
                    ...READING_EXERCISES.filter(r => favoriteStudies.includes(r.id)).map(r => ({
                      id: r.id,
                      name: r.name,
                    })),
                    ...WARMUP_EXERCISES.filter(w => favoriteStudies.includes(w.id)).map(w => ({
                      id: w.id,
                      name: w.name,
                    })),
                    ...POLYRHYTHM_EXERCISES.filter(p => favoriteStudies.includes(p.id)).map(p => ({
                      id: p.id,
                      name: p.name,
                    })),
                    ...SAMBA_ENDURANCE_STUDIES.filter(e => favoriteStudies.includes(e.id)).map(e => ({
                      id: e.id,
                      name: `${e.name} — ${e.ptName}`,
                    })),
                    ...ENDURANCE_STUDIES.filter(e => favoriteStudies.includes(e.id)).map(e => ({
                      id: e.id,
                      name: `#${e.number.toString().padStart(2, '0')} — ${e.name}`,
                    })),
                    ...WILCOXON_SOLOS.filter(s => favoriteStudies.includes(s.id)).map(s => ({
                      id: s.id,
                      name: `${s.name} (${s.timeSignature})`,
                    })),
                    ...ALL_STUDIES.filter(s => favoriteStudies.includes(s.id)),
                  ]
                  : activeCategory === 'polyrhythms'
                    ? POLYRHYTHMS
                    : READING
                ).map(study => (
                  <option key={study.id} value={study.id} className="text-white font-medium">
                    {study.name} {studiedExercises.includes(study.id) ? '✓' : ''}
                  </option>
                ))}
              </select>
              <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center px-4 text-zinc-400">
                <svg className="fill-current h-4 w-4" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20"><path d="M9.293 12.95l.707.707L15.657 8l-1.414-1.414L10 10.828 5.757 6.586 4.343 8z" /></svg>
              </div>
            </div>
          </div>
        )}
      </div>

      {activeCategory === 'rudiments' ? (
        <Rudiments40ScoreView
          theme="rudiments"
          favoriteIds={favoriteStudies}
          onToggleFavorite={toggleFavorite}
        />
      ) : activeCategory === 'warmup' ? (
        <PolyrhythmInteractiveView
          items={WARMUP_EXERCISES}
          badge=""
          title=""
          subtitle=""
          theme="warmup"
          favoriteIds={favoriteStudies}
          onToggleFavorite={toggleFavorite}
        />
      ) : activeCategory === 'polyrhythms' ? (
        <PolyrhythmInteractiveView
          items={POLYRHYTHM_EXERCISES}
          badge=""
          title=""
          subtitle=""
          theme="polyrhythms"
          favoriteIds={favoriteStudies}
          onToggleFavorite={toggleFavorite}
        />
      ) : activeCategory === 'reading' ? (
        <ReadingInteractiveView
          favoriteIds={favoriteStudies}
          onToggleFavorite={toggleFavorite}
        />
      ) : activeCategory === 'samba-endurance' ? (
        !hasAnnualAccess('samba-endurance') ? (
          <div className="bg-gradient-to-br from-zinc-900 via-amber-950/20 to-zinc-900 border border-yellow-500/40 rounded-3xl p-6 sm:p-8 text-center shadow-2xl space-y-5 max-w-2xl mx-auto">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-yellow-500/15 border border-yellow-500/30 text-yellow-300 text-xs font-black uppercase tracking-wider">
              <Crown size={14} />
              RECURSOS PREMIUM
            </div>
            <div className="space-y-2">
              <h3 className="text-xl sm:text-2xl font-black text-white">
                VÁ PARA O PRÓXIMO NÍVEL
              </h3>
              <p className="text-sm text-zinc-300 max-w-lg mx-auto">
                Tenha <span className="text-yellow-300 font-black underline decoration-yellow-400/60 underline-offset-2">acesso completo por 1 ANO INTEIRO</span> a todos esses recursos. Ao cancelar ou vencer, continue com o seu acesso vitalício normalmente.
              </p>
            </div>
            <div className="bg-zinc-950/80 border border-zinc-800 rounded-2xl p-4 sm:p-5 text-left space-y-2.5 text-sm sm:text-base font-semibold text-zinc-100 max-w-lg mx-auto">
              <div className="flex items-center gap-2.5"><Check size={17} className="text-yellow-400 shrink-0" /><span>👑 Resistência No Samba (Claves de samba interativas)</span></div>
              <div className="flex items-center gap-2.5"><Check size={17} className="text-yellow-400 shrink-0" /><span>👑 Resistência Progressiva (10 estudos progressivos)</span></div>
              <div className="flex items-center gap-2.5"><Check size={17} className="text-yellow-400 shrink-0" /><span>👑 Inward Paradiddles (9 estudos)</span></div>
              <div className="flex items-center gap-2.5"><Check size={17} className="text-yellow-400 shrink-0" /><span>👑 Stick Control (Todas as atividades do livro de forma interativa)</span></div>
              <div className="flex items-center gap-2.5"><Check size={17} className="text-yellow-400 shrink-0" /><span>👑 Criador de Partitura (Para PC)</span></div>
              <div className="flex items-center gap-2.5"><Check size={17} className="text-yellow-400 shrink-0" /><span>👑 Play-Along IA (Tire a bateria da música)</span></div>
              <div className="flex items-center gap-2.5"><Check size={17} className="text-yellow-400 shrink-0" /><span>👑 Pozzoli Rítmico (Todas as atividades do livro de forma interativa)</span></div>
              <div className="flex items-center gap-2.5"><Check size={17} className="text-yellow-400 shrink-0" /><span>👑 Memória Ritmica</span></div>
              <div className="flex items-center gap-2.5"><Check size={17} className="text-yellow-400 shrink-0" /><span>👑 Desafio Ritmico</span></div>
              <div className="flex items-center gap-2.5"><Check size={17} className="text-yellow-400 shrink-0" /><span>👑 Eco Rítmico (Ouça e Repita • Ritmos infinitos)</span></div>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
              <a
                href={PRO_CHECKOUT_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 bg-yellow-500 hover:bg-yellow-400 text-black font-black text-sm px-5 py-3 rounded-xl shadow-lg shadow-yellow-500/20 transition-colors"
              >
                <Crown size={16} />
                <span>QUERO AVANÇAR!</span>
                <ArrowUpRight size={16} />
              </a>
            </div>
          </div>
        ) : (
          <Rudiments40ScoreView
            key="samba-endurance"
            items={SAMBA_ENDURANCE_STUDIES}
            badge={`${SAMBA_ENDURANCE_STUDIES.length} ESTUDOS`}
            title="Resistência No Samba"
            subtitle="Pratique as claves de samba em semicolcheias contínuas com acentos e metas progressivas."
            planLabel="Assinatura Anual"
            theme="samba"
            singleLineStaff={true}
            soundInstrument="hihat"
            hidePlayButton={true}
            onStudyChange={(num) => setSambaEnduranceStudyNumber(num)}
            favoriteIds={favoriteStudies}
            onToggleFavorite={toggleFavorite}
            externalTrigger={sambaEnduranceTrigger}
            afterScoreSlot={
              <EnduranceGoalsPanel
                selectedStudyNumber={sambaEnduranceStudyNumber}
                defaultGoals={DEFAULT_SAMBA_ENDURANCE_GOALS}
                storageKey={SAMBA_ENDURANCE_GOALS_STORAGE_KEY}
                panelTitle="Metas de Resistência no Samba"
                onTriggerStudy={(opts) => {
                  if (opts.studyNumber !== undefined) {
                    setSambaEnduranceStudyNumber(opts.studyNumber);
                  }
                  setSambaEnduranceTrigger((prev) => ({
                    seq: (prev?.seq ?? 0) + 1,
                    ...opts,
                  }));
                }}
              />
            }
          />
        )
      ) : activeCategory === 'endurance' ? (
        !hasAnnualAccess('endurance') ? (
          <div className="bg-gradient-to-br from-zinc-900 via-amber-950/20 to-zinc-900 border border-yellow-500/40 rounded-3xl p-6 sm:p-8 text-center shadow-2xl space-y-5 max-w-2xl mx-auto">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-yellow-500/15 border border-yellow-500/30 text-yellow-300 text-xs font-black uppercase tracking-wider">
              <Crown size={14} />
              RECURSOS PREMIUM
            </div>
            <div className="space-y-2">
              <h3 className="text-xl sm:text-2xl font-black text-white">
                VÁ PARA O PRÓXIMO NÍVEL
              </h3>
              <p className="text-sm text-zinc-300 max-w-lg mx-auto">
                Tenha <span className="text-yellow-300 font-black underline decoration-yellow-400/60 underline-offset-2">acesso completo por 1 ANO INTEIRO</span> a todos esses recursos. Ao cancelar ou vencer, continue com o seu acesso vitalício normalmente.
              </p>
            </div>
            <div className="bg-zinc-950/80 border border-zinc-800 rounded-2xl p-4 sm:p-5 text-left space-y-2.5 text-sm sm:text-base font-semibold text-zinc-100 max-w-lg mx-auto">
              <div className="flex items-center gap-2.5"><Check size={17} className="text-yellow-400 shrink-0" /><span>👑 Resistência No Samba (Claves de samba interativas)</span></div>
              <div className="flex items-center gap-2.5"><Check size={17} className="text-yellow-400 shrink-0" /><span>👑 Resistência Progressiva (10 estudos progressivos)</span></div>
              <div className="flex items-center gap-2.5"><Check size={17} className="text-yellow-400 shrink-0" /><span>👑 Inward Paradiddles (9 estudos)</span></div>
              <div className="flex items-center gap-2.5"><Check size={17} className="text-yellow-400 shrink-0" /><span>👑 Stick Control (Todas as atividades do livro de forma interativa)</span></div>
              <div className="flex items-center gap-2.5"><Check size={17} className="text-yellow-400 shrink-0" /><span>👑 Criador de Partitura (Para PC)</span></div>
              <div className="flex items-center gap-2.5"><Check size={17} className="text-yellow-400 shrink-0" /><span>👑 Play-Along IA (Tire a bateria da música)</span></div>
              <div className="flex items-center gap-2.5"><Check size={17} className="text-yellow-400 shrink-0" /><span>👑 Pozzoli Rítmico (Todas as atividades do livro de forma interativa)</span></div>
              <div className="flex items-center gap-2.5"><Check size={17} className="text-yellow-400 shrink-0" /><span>👑 Memória Ritmica</span></div>
              <div className="flex items-center gap-2.5"><Check size={17} className="text-yellow-400 shrink-0" /><span>👑 Desafio Ritmico</span></div>
              <div className="flex items-center gap-2.5"><Check size={17} className="text-yellow-400 shrink-0" /><span>👑 Eco Rítmico (Ouça e Repita • Ritmos infinitos)</span></div>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
              <a
                href={PRO_CHECKOUT_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 bg-yellow-500 hover:bg-yellow-400 text-black font-black text-sm px-5 py-3 rounded-xl shadow-lg shadow-yellow-500/20 transition-colors"
              >
                <Crown size={16} />
                <span>QUERO AVANÇAR!</span>
                <ArrowUpRight size={16} />
              </a>
            </div>
          </div>
        ) : (
          <Rudiments40ScoreView
            items={ENDURANCE_STUDIES}
            badge="10 ESTUDOS"
            title="Resistência na Partitura"
            subtitle="10 estudos progressivos interativos para resistência, controle e velocidade."
            planLabel="Assinatura Anual"
            theme="endurance"
            hidePlayButton={true}
            onStudyChange={(num) => setEnduranceStudyNumber(num)}
            favoriteIds={favoriteStudies}
            onToggleFavorite={toggleFavorite}
            externalTrigger={enduranceTrigger}
            afterScoreSlot={
              <EnduranceGoalsPanel
                selectedStudyNumber={enduranceStudyNumber}
                onTriggerStudy={(opts) => {
                  if (opts.studyNumber !== undefined) {
                    setEnduranceStudyNumber(opts.studyNumber);
                  }
                  setEnduranceTrigger((prev) => ({
                    seq: (prev?.seq ?? 0) + 1,
                    ...opts,
                  }));
                }}
              />
            }
          />
        )
      ) : activeCategory === 'paradiddles' ? (
        <Rudiments40ScoreView
          items={PARADIDDLES_SINGLES_STUDIES}
          badge="15 ESTUDOS"
          title="Paradiddles Singles na Partitura"
          subtitle="Permutações de acentos em R L R R L R L L com caixa acústica e contagem."
          theme="paradiddles"
          favoriteIds={favoriteStudies}
          onToggleFavorite={toggleFavorite}
        />
      ) : activeCategory === 'inward-paradiddles' ? (
        !hasAnnualAccess('inward-paradiddles') ? (
          <div className="bg-gradient-to-br from-zinc-900 via-amber-950/20 to-zinc-900 border border-yellow-500/40 rounded-3xl p-6 sm:p-8 text-center shadow-2xl space-y-5 max-w-2xl mx-auto">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-yellow-500/15 border border-yellow-500/30 text-yellow-300 text-xs font-black uppercase tracking-wider">
              <Crown size={14} />
              RECURSOS PREMIUM
            </div>
            <div className="space-y-2">
              <h3 className="text-xl sm:text-2xl font-black text-white">
                VÁ PARA O PRÓXIMO NÍVEL
              </h3>
              <p className="text-sm text-zinc-300 max-w-lg mx-auto">
                Tenha <span className="text-yellow-300 font-black underline decoration-yellow-400/60 underline-offset-2">acesso completo por 1 ANO INTEIRO</span> a todos esses recursos. Ao cancelar ou vencer, continue com o seu acesso vitalício normalmente.
              </p>
            </div>
            <div className="bg-zinc-950/80 border border-zinc-800 rounded-2xl p-4 sm:p-5 text-left space-y-2.5 text-sm sm:text-base font-semibold text-zinc-100 max-w-lg mx-auto">
              <div className="flex items-center gap-2.5"><Check size={17} className="text-yellow-400 shrink-0" /><span>👑 Resistência No Samba (Claves de samba interativas)</span></div>
              <div className="flex items-center gap-2.5"><Check size={17} className="text-yellow-400 shrink-0" /><span>👑 Resistência Progressiva (10 estudos progressivos)</span></div>
              <div className="flex items-center gap-2.5"><Check size={17} className="text-yellow-400 shrink-0" /><span>👑 Inward Paradiddles (9 estudos)</span></div>
              <div className="flex items-center gap-2.5"><Check size={17} className="text-yellow-400 shrink-0" /><span>👑 Stick Control (Todas as atividades do livro de forma interativa)</span></div>
              <div className="flex items-center gap-2.5"><Check size={17} className="text-yellow-400 shrink-0" /><span>👑 Criador de Partitura (Para PC)</span></div>
              <div className="flex items-center gap-2.5"><Check size={17} className="text-yellow-400 shrink-0" /><span>👑 Play-Along IA (Tire a bateria da música)</span></div>
              <div className="flex items-center gap-2.5"><Check size={17} className="text-yellow-400 shrink-0" /><span>👑 Pozzoli Rítmico (Todas as atividades do livro de forma interativa)</span></div>
              <div className="flex items-center gap-2.5"><Check size={17} className="text-yellow-400 shrink-0" /><span>👑 Memória Ritmica</span></div>
              <div className="flex items-center gap-2.5"><Check size={17} className="text-yellow-400 shrink-0" /><span>👑 Desafio Ritmico</span></div>
              <div className="flex items-center gap-2.5"><Check size={17} className="text-yellow-400 shrink-0" /><span>👑 Eco Rítmico (Ouça e Repita • Ritmos infinitos)</span></div>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
              <a
                href={PRO_CHECKOUT_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 bg-yellow-500 hover:bg-yellow-400 text-black font-black text-sm px-5 py-3 rounded-xl shadow-lg shadow-yellow-500/20 transition-colors"
              >
                <Crown size={16} />
                <span>QUERO AVANÇAR!</span>
                <ArrowUpRight size={16} />
              </a>
            </div>
          </div>
        ) : (
          <Rudiments40ScoreView
            items={INWARD_PARADIDDLES_STUDIES}
            badge="9 ESTUDOS"
            title="Inward Paradiddles na Partitura"
            subtitle="Permutações de acentos em R L L R L R R L com caixa acústica e contagem."
            planLabel="Assinatura Anual"
            theme="inward"
            favoriteIds={favoriteStudies}
            onToggleFavorite={toggleFavorite}
          />
        )
      ) : activeCategory === 'wilcoxon' ? (
        !hasAnnualAccess('wilcoxon') ? (
          <div className="bg-gradient-to-br from-zinc-900 via-amber-950/20 to-zinc-900 border border-yellow-500/40 rounded-3xl p-6 sm:p-8 text-center shadow-2xl space-y-5 max-w-2xl mx-auto">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-yellow-500/15 border border-yellow-500/30 text-yellow-300 text-xs font-black uppercase tracking-wider">
              <Crown size={14} />
              RECURSOS PREMIUM
            </div>
            <div className="space-y-2">
              <h3 className="text-xl sm:text-2xl font-black text-white">
                VÁ PARA O PRÓXIMO NÍVEL
              </h3>
              <p className="text-sm text-zinc-300 max-w-lg mx-auto">
                Tenha <span className="text-yellow-300 font-black underline decoration-yellow-400/60 underline-offset-2">acesso completo por 1 ANO INTEIRO</span> a todos esses recursos. Ao cancelar ou vencer, continue com o seu acesso vitalício normalmente.
              </p>
            </div>
            <div className="bg-zinc-950/80 border border-zinc-800 rounded-2xl p-4 sm:p-5 text-left space-y-2.5 text-sm sm:text-base font-semibold text-zinc-100 max-w-lg mx-auto">
              <div className="flex items-center gap-2.5"><Check size={17} className="text-yellow-400 shrink-0" /><span>👑 Resistência No Samba (Claves de samba interativas)</span></div>
              <div className="flex items-center gap-2.5"><Check size={17} className="text-yellow-400 shrink-0" /><span>👑 Resistência Progressiva (10 estudos progressivos)</span></div>
              <div className="flex items-center gap-2.5"><Check size={17} className="text-yellow-400 shrink-0" /><span>👑 Inward Paradiddles (9 estudos)</span></div>
              <div className="flex items-center gap-2.5"><Check size={17} className="text-yellow-400 shrink-0" /><span>👑 Stick Control (Todas as atividades do livro de forma interativa)</span></div>
              <div className="flex items-center gap-2.5"><Check size={17} className="text-yellow-400 shrink-0" /><span>👑 Criador de Partitura (Para PC)</span></div>
              <div className="flex items-center gap-2.5"><Check size={17} className="text-yellow-400 shrink-0" /><span>👑 Play-Along IA (Tire a bateria da música)</span></div>
              <div className="flex items-center gap-2.5"><Check size={17} className="text-yellow-400 shrink-0" /><span>👑 Pozzoli Rítmico (Todas as atividades do livro de forma interativa)</span></div>
              <div className="flex items-center gap-2.5"><Check size={17} className="text-yellow-400 shrink-0" /><span>👑 Memória Ritmica</span></div>
              <div className="flex items-center gap-2.5"><Check size={17} className="text-yellow-400 shrink-0" /><span>👑 Desafio Ritmico</span></div>
              <div className="flex items-center gap-2.5"><Check size={17} className="text-yellow-400 shrink-0" /><span>👑 Eco Rítmico (Ouça e Repita • Ritmos infinitos)</span></div>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
              <a
                href={PRO_CHECKOUT_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 bg-yellow-500 hover:bg-yellow-400 text-black font-black text-sm px-5 py-3 rounded-xl shadow-lg shadow-yellow-500/20 transition-colors"
              >
                <Crown size={16} />
                <span>QUERO AVANÇAR!</span>
                <ArrowUpRight size={16} />
              </a>
            </div>
          </div>
        ) : (
          <WilcoxonSolosView
            favoriteIds={favoriteStudies}
            onToggleFavorite={toggleFavorite}
          />
        )
      ) : activeCategory === 'score-creator' ? (
        !hasAnnualAccess('score-creator') ? (
          <div className="bg-gradient-to-br from-zinc-900 via-amber-950/20 to-zinc-900 border border-yellow-500/40 rounded-3xl p-6 sm:p-8 text-center shadow-2xl space-y-5 max-w-2xl mx-auto">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-yellow-500/15 border border-yellow-500/30 text-yellow-300 text-xs font-black uppercase tracking-wider">
              <Crown size={14} />
              RECURSOS PREMIUM
            </div>
            <div className="space-y-2">
              <h3 className="text-xl sm:text-2xl font-black text-white">
                VÁ PARA O PRÓXIMO NÍVEL
              </h3>
              <p className="text-sm text-zinc-300 max-w-lg mx-auto">
                Tenha <span className="text-yellow-300 font-black underline decoration-yellow-400/60 underline-offset-2">acesso completo por 1 ANO INTEIRO</span> a todos esses recursos. Ao cancelar ou vencer, continue com o seu acesso vitalício normalmente.
              </p>
            </div>
            <div className="bg-zinc-950/80 border border-zinc-800 rounded-2xl p-4 sm:p-5 text-left space-y-2.5 text-sm sm:text-base font-semibold text-zinc-100 max-w-lg mx-auto">
              <div className="flex items-center gap-2.5"><Check size={17} className="text-yellow-400 shrink-0" /><span>👑 Resistência No Samba (Claves de samba interativas)</span></div>
              <div className="flex items-center gap-2.5"><Check size={17} className="text-yellow-400 shrink-0" /><span>👑 Resistência Progressiva (10 estudos progressivos)</span></div>
              <div className="flex items-center gap-2.5"><Check size={17} className="text-yellow-400 shrink-0" /><span>👑 Inward Paradiddles (9 estudos)</span></div>
              <div className="flex items-center gap-2.5"><Check size={17} className="text-yellow-400 shrink-0" /><span>👑 Stick Control (Todas as atividades do livro de forma interativa)</span></div>
              <div className="flex items-center gap-2.5"><Check size={17} className="text-yellow-400 shrink-0" /><span>👑 Criador de Partitura (Para PC)</span></div>
              <div className="flex items-center gap-2.5"><Check size={17} className="text-yellow-400 shrink-0" /><span>👑 Play-Along IA (Tire a bateria da música)</span></div>
              <div className="flex items-center gap-2.5"><Check size={17} className="text-yellow-400 shrink-0" /><span>👑 Pozzoli Rítmico (Todas as atividades do livro de forma interativa)</span></div>
              <div className="flex items-center gap-2.5"><Check size={17} className="text-yellow-400 shrink-0" /><span>👑 Memória Ritmica</span></div>
              <div className="flex items-center gap-2.5"><Check size={17} className="text-yellow-400 shrink-0" /><span>👑 Desafio Ritmico</span></div>
              <div className="flex items-center gap-2.5"><Check size={17} className="text-yellow-400 shrink-0" /><span>👑 Eco Rítmico (Ouça e Repita • Ritmos infinitos)</span></div>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
              <a
                href={PRO_CHECKOUT_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 bg-yellow-500 hover:bg-yellow-400 text-black font-black text-sm px-5 py-3 rounded-xl shadow-lg shadow-yellow-500/20 transition-colors"
              >
                <Crown size={16} />
                <span>QUERO AVANÇAR!</span>
                <ArrowUpRight size={16} />
              </a>
            </div>
          </div>
        ) : (
          <>
            <div className="sm:hidden bg-gradient-to-br from-zinc-900 via-amber-950/20 to-zinc-900 border border-yellow-500/30 rounded-3xl p-6 text-center shadow-2xl space-y-4 max-w-md mx-auto">
              <div className="w-12 h-12 rounded-2xl bg-yellow-500/15 border border-yellow-500/30 flex items-center justify-center mx-auto text-yellow-400">
                <Smartphone size={24} />
              </div>
              <div className="space-y-1.5">
                <h3 className="text-lg font-black text-white">
                  Criador de Partitura
                </h3>
                <p className="text-sm text-zinc-300 font-medium leading-relaxed">
                  Abra no <strong className="text-white">computador</strong> ou <strong className="text-white">tablet</strong> para aproveitar todos os recursos do Criador de Partitura.
                </p>
              </div>
              <div className="bg-zinc-950/80 border border-zinc-800 rounded-2xl p-3.5 space-y-2">
                <p className="text-[11px] uppercase tracking-wider font-bold text-zinc-400">
                  Use sempre esse link
                </p>
                <a
                  href="https://bateranotempo.vercel.app/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-xl bg-yellow-500/10 border border-yellow-500/30 text-yellow-300 hover:text-yellow-200 font-bold text-xs break-all transition-colors"
                >
                  <span>https://bateranotempo.vercel.app/</span>
                  <ArrowUpRight size={13} className="shrink-0" />
                </a>
              </div>
              <button
                type="button"
                onClick={() => setActiveCategory('rudiments')}
                className="w-full inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-yellow-500 hover:bg-yellow-400 text-black font-black text-sm transition-colors"
              >
                <ArrowLeft size={16} />
                Voltar
              </button>
            </div>
            <div className="hidden sm:block">
              <DrumScoreCreator onClose={() => setActiveCategory('rudiments')} />
            </div>
          </>
        )
      ) : activeCategory === 'play-along' ? (
        !hasAnnualAccess('play-along') ? (
          <div className="bg-gradient-to-br from-zinc-900 via-amber-950/20 to-zinc-900 border border-yellow-500/40 rounded-3xl p-6 sm:p-8 text-center shadow-2xl space-y-5 max-w-2xl mx-auto">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-yellow-500/15 border border-yellow-500/30 text-yellow-300 text-xs font-black uppercase tracking-wider">
              <Crown size={14} />
              RECURSOS PREMIUM
            </div>
            <div className="space-y-2">
              <h3 className="text-xl sm:text-2xl font-black text-white">
                VÁ PARA O PRÓXIMO NÍVEL
              </h3>
              <p className="text-sm text-zinc-300 max-w-lg mx-auto">
                Tenha <span className="text-yellow-300 font-black underline decoration-yellow-400/60 underline-offset-2">acesso completo por 1 ANO INTEIRO</span> a todos esses recursos. Ao cancelar ou vencer, continue com o seu acesso vitalício normalmente.
              </p>
            </div>
            <div className="bg-zinc-950/80 border border-zinc-800 rounded-2xl p-4 sm:p-5 text-left space-y-2.5 text-sm sm:text-base font-semibold text-zinc-100 max-w-lg mx-auto">
              <div className="flex items-center gap-2.5"><Check size={17} className="text-yellow-400 shrink-0" /><span>👑 Resistência No Samba (Claves de samba interativas)</span></div>
              <div className="flex items-center gap-2.5"><Check size={17} className="text-yellow-400 shrink-0" /><span>👑 Resistência Progressiva (10 estudos progressivos)</span></div>
              <div className="flex items-center gap-2.5"><Check size={17} className="text-yellow-400 shrink-0" /><span>👑 Inward Paradiddles (9 estudos)</span></div>
              <div className="flex items-center gap-2.5"><Check size={17} className="text-yellow-400 shrink-0" /><span>👑 Stick Control (Todas as atividades do livro de forma interativa)</span></div>
              <div className="flex items-center gap-2.5"><Check size={17} className="text-yellow-400 shrink-0" /><span>👑 Criador de Partitura (Para PC)</span></div>
              <div className="flex items-center gap-2.5"><Check size={17} className="text-yellow-400 shrink-0" /><span>👑 Play-Along IA (Tire a bateria da música)</span></div>
              <div className="flex items-center gap-2.5"><Check size={17} className="text-yellow-400 shrink-0" /><span>👑 Pozzoli Rítmico (Todas as atividades do livro de forma interativa)</span></div>
              <div className="flex items-center gap-2.5"><Check size={17} className="text-yellow-400 shrink-0" /><span>👑 Memória Ritmica</span></div>
              <div className="flex items-center gap-2.5"><Check size={17} className="text-yellow-400 shrink-0" /><span>👑 Desafio Ritmico</span></div>
              <div className="flex items-center gap-2.5"><Check size={17} className="text-yellow-400 shrink-0" /><span>👑 Eco Rítmico (Ouça e Repita • Ritmos infinitos)</span></div>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
              <a
                href={PRO_CHECKOUT_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 bg-yellow-500 hover:bg-yellow-400 text-black font-black text-sm px-5 py-3 rounded-xl shadow-lg shadow-yellow-500/20 transition-colors"
              >
                <Crown size={16} />
                <span>QUERO AVANÇAR!</span>
                <ArrowUpRight size={16} />
              </a>
            </div>
          </div>
        ) : (
          <PlayAlongNoDrumsView />
        )
      ) : activeCategory === 'pozzoli-library' ? (
        !hasAnnualAccess('pozzoli-library') ? (
          <div className="bg-gradient-to-br from-zinc-900 via-amber-950/20 to-zinc-900 border border-yellow-500/40 rounded-3xl p-6 sm:p-8 text-center shadow-2xl space-y-5 max-w-2xl mx-auto">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-yellow-500/15 border border-yellow-500/30 text-yellow-300 text-xs font-black uppercase tracking-wider">
              <Crown size={14} />
              RECURSOS PREMIUM
            </div>
            <div className="space-y-2">
              <h3 className="text-xl sm:text-2xl font-black text-white">
                VÁ PARA O PRÓXIMO NÍVEL
              </h3>
              <p className="text-sm text-zinc-300 max-w-lg mx-auto">
                Tenha <span className="text-yellow-300 font-black underline decoration-yellow-400/60 underline-offset-2">acesso completo por 1 ANO INTEIRO</span> a todos esses recursos. Ao cancelar ou vencer, continue com o seu acesso vitalício normalmente.
              </p>
            </div>
            <div className="bg-zinc-950/80 border border-zinc-800 rounded-2xl p-4 sm:p-5 text-left space-y-2.5 text-sm sm:text-base font-semibold text-zinc-100 max-w-lg mx-auto">
              <div className="flex items-center gap-2.5"><Check size={17} className="text-yellow-400 shrink-0" /><span>👑 Resistência No Samba (Claves de samba interativas)</span></div>
              <div className="flex items-center gap-2.5"><Check size={17} className="text-yellow-400 shrink-0" /><span>👑 Resistência Progressiva (10 estudos progressivos)</span></div>
              <div className="flex items-center gap-2.5"><Check size={17} className="text-yellow-400 shrink-0" /><span>👑 Inward Paradiddles (9 estudos)</span></div>
              <div className="flex items-center gap-2.5"><Check size={17} className="text-yellow-400 shrink-0" /><span>👑 Stick Control (Todas as atividades do livro de forma interativa)</span></div>
              <div className="flex items-center gap-2.5"><Check size={17} className="text-yellow-400 shrink-0" /><span>👑 Criador de Partitura (Para PC)</span></div>
              <div className="flex items-center gap-2.5"><Check size={17} className="text-yellow-400 shrink-0" /><span>👑 Play-Along IA (Tire a bateria da música)</span></div>
              <div className="flex items-center gap-2.5"><Check size={17} className="text-yellow-400 shrink-0" /><span>👑 Pozzoli Rítmico (Todas as atividades do livro de forma interativa)</span></div>
              <div className="flex items-center gap-2.5"><Check size={17} className="text-yellow-400 shrink-0" /><span>👑 Memória Ritmica</span></div>
              <div className="flex items-center gap-2.5"><Check size={17} className="text-yellow-400 shrink-0" /><span>👑 Desafio Ritmico</span></div>
              <div className="flex items-center gap-2.5"><Check size={17} className="text-yellow-400 shrink-0" /><span>👑 Eco Rítmico (Ouça e Repita • Ritmos infinitos)</span></div>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
              <a
                href={PRO_CHECKOUT_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 bg-yellow-500 hover:bg-yellow-400 text-black font-black text-sm px-5 py-3 rounded-xl shadow-lg shadow-yellow-500/20 transition-colors"
              >
                <Crown size={16} />
                <span>QUERO AVANÇAR!</span>
                <ArrowUpRight size={16} />
              </a>
            </div>
          </div>
        ) : (
          <PozzoliLibraryView />
        )
      ) : activeCategory === 'pozzoli-memory' ? (
        !hasAnnualAccess('pozzoli-memory') ? (
          <div className="bg-gradient-to-br from-zinc-900 via-amber-950/20 to-zinc-900 border border-yellow-500/40 rounded-3xl p-6 sm:p-8 text-center shadow-2xl space-y-5 max-w-2xl mx-auto">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-yellow-500/15 border border-yellow-500/30 text-yellow-300 text-xs font-black uppercase tracking-wider">
              <Crown size={14} />
              RECURSOS PREMIUM
            </div>
            <div className="space-y-2">
              <h3 className="text-xl sm:text-2xl font-black text-white">
                VÁ PARA O PRÓXIMO NÍVEL
              </h3>
              <p className="text-sm text-zinc-300 max-w-lg mx-auto">
                Tenha <span className="text-yellow-300 font-black underline decoration-yellow-400/60 underline-offset-2">acesso completo por 1 ANO INTEIRO</span> a todos esses recursos. Ao cancelar ou vencer, continue com o seu acesso vitalício normalmente.
              </p>
            </div>
            <div className="bg-zinc-950/80 border border-zinc-800 rounded-2xl p-4 sm:p-5 text-left space-y-2.5 text-sm sm:text-base font-semibold text-zinc-100 max-w-lg mx-auto">
              <div className="flex items-center gap-2.5"><Check size={17} className="text-yellow-400 shrink-0" /><span>👑 Resistência No Samba (Claves de samba interativas)</span></div>
              <div className="flex items-center gap-2.5"><Check size={17} className="text-yellow-400 shrink-0" /><span>👑 Resistência Progressiva (10 estudos progressivos)</span></div>
              <div className="flex items-center gap-2.5"><Check size={17} className="text-yellow-400 shrink-0" /><span>👑 Inward Paradiddles (9 estudos)</span></div>
              <div className="flex items-center gap-2.5"><Check size={17} className="text-yellow-400 shrink-0" /><span>👑 Stick Control (Todas as atividades do livro de forma interativa)</span></div>
              <div className="flex items-center gap-2.5"><Check size={17} className="text-yellow-400 shrink-0" /><span>👑 Criador de Partitura (Para PC)</span></div>
              <div className="flex items-center gap-2.5"><Check size={17} className="text-yellow-400 shrink-0" /><span>👑 Play-Along IA (Tire a bateria da música)</span></div>
              <div className="flex items-center gap-2.5"><Check size={17} className="text-yellow-400 shrink-0" /><span>👑 Pozzoli Rítmico (Todas as atividades do livro de forma interativa)</span></div>
              <div className="flex items-center gap-2.5"><Check size={17} className="text-yellow-400 shrink-0" /><span>👑 Memória Ritmica</span></div>
              <div className="flex items-center gap-2.5"><Check size={17} className="text-yellow-400 shrink-0" /><span>👑 Desafio Ritmico</span></div>
              <div className="flex items-center gap-2.5"><Check size={17} className="text-yellow-400 shrink-0" /><span>👑 Eco Rítmico (Ouça e Repita • Ritmos infinitos)</span></div>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
              <a
                href={PRO_CHECKOUT_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 bg-yellow-500 hover:bg-yellow-400 text-black font-black text-sm px-5 py-3 rounded-xl shadow-lg shadow-yellow-500/20 transition-colors"
              >
                <Crown size={16} />
                <span>QUERO AVANÇAR!</span>
                <ArrowUpRight size={16} />
              </a>
            </div>
          </div>
        ) : (
          <RhythmMemoryModule />
        )
      ) : activeCategory === 'pozzoli-streak' ? (
        !hasAnnualAccess('pozzoli-streak') ? (
          <div className="bg-gradient-to-br from-zinc-900 via-amber-950/20 to-zinc-900 border border-yellow-500/40 rounded-3xl p-6 sm:p-8 text-center shadow-2xl space-y-5 max-w-2xl mx-auto">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-yellow-500/15 border border-yellow-500/30 text-yellow-300 text-xs font-black uppercase tracking-wider">
              <Crown size={14} />
              RECURSOS PREMIUM
            </div>
            <div className="space-y-2">
              <h3 className="text-xl sm:text-2xl font-black text-white">
                VÁ PARA O PRÓXIMO NÍVEL
              </h3>
              <p className="text-sm text-zinc-300 max-w-lg mx-auto">
                Tenha <span className="text-yellow-300 font-black underline decoration-yellow-400/60 underline-offset-2">acesso completo por 1 ANO INTEIRO</span> a todos esses recursos. Ao cancelar ou vencer, continue com o seu acesso vitalício normalmente.
              </p>
            </div>
            <div className="bg-zinc-950/80 border border-zinc-800 rounded-2xl p-4 sm:p-5 text-left space-y-2.5 text-sm sm:text-base font-semibold text-zinc-100 max-w-lg mx-auto">
              <div className="flex items-center gap-2.5"><Check size={17} className="text-yellow-400 shrink-0" /><span>👑 Resistência No Samba (Claves de samba interativas)</span></div>
              <div className="flex items-center gap-2.5"><Check size={17} className="text-yellow-400 shrink-0" /><span>👑 Resistência Progressiva (10 estudos progressivos)</span></div>
              <div className="flex items-center gap-2.5"><Check size={17} className="text-yellow-400 shrink-0" /><span>👑 Inward Paradiddles (9 estudos)</span></div>
              <div className="flex items-center gap-2.5"><Check size={17} className="text-yellow-400 shrink-0" /><span>👑 Stick Control (Todas as atividades do livro de forma interativa)</span></div>
              <div className="flex items-center gap-2.5"><Check size={17} className="text-yellow-400 shrink-0" /><span>👑 Criador de Partitura (Para PC)</span></div>
              <div className="flex items-center gap-2.5"><Check size={17} className="text-yellow-400 shrink-0" /><span>👑 Play-Along IA (Tire a bateria da música)</span></div>
              <div className="flex items-center gap-2.5"><Check size={17} className="text-yellow-400 shrink-0" /><span>👑 Pozzoli Rítmico (Todas as atividades do livro de forma interativa)</span></div>
              <div className="flex items-center gap-2.5"><Check size={17} className="text-yellow-400 shrink-0" /><span>👑 Memória Ritmica</span></div>
              <div className="flex items-center gap-2.5"><Check size={17} className="text-yellow-400 shrink-0" /><span>👑 Desafio Ritmico</span></div>
              <div className="flex items-center gap-2.5"><Check size={17} className="text-yellow-400 shrink-0" /><span>👑 Eco Rítmico (Ouça e Repita • Ritmos infinitos)</span></div>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
              <a
                href={PRO_CHECKOUT_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 bg-yellow-500 hover:bg-yellow-400 text-black font-black text-sm px-5 py-3 rounded-xl shadow-lg shadow-yellow-500/20 transition-colors"
              >
                <Crown size={16} />
                <span>QUERO AVANÇAR!</span>
                <ArrowUpRight size={16} />
              </a>
            </div>
          </div>
        ) : (
          <RhythmStreakModule />
        )
      ) : activeCategory === 'echo-playing' ? (
        !hasAnnualAccess('echo-playing') ? (
          <div className="bg-gradient-to-br from-zinc-900 via-amber-950/20 to-zinc-900 border border-yellow-500/40 rounded-3xl p-6 sm:p-8 text-center shadow-2xl space-y-5 max-w-2xl mx-auto">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-yellow-500/15 border border-yellow-500/30 text-yellow-300 text-xs font-black uppercase tracking-wider">
              <Crown size={14} />
              RECURSOS PREMIUM
            </div>
            <div className="space-y-2">
              <h3 className="text-xl sm:text-2xl font-black text-white">
                VÁ PARA O PRÓXIMO NÍVEL
              </h3>
              <p className="text-sm text-zinc-300 max-w-lg mx-auto">
                Tenha <span className="text-yellow-300 font-black underline decoration-yellow-400/60 underline-offset-2">acesso completo por 1 ANO INTEIRO</span> a todos esses recursos. Ao cancelar ou vencer, continue com o seu acesso vitalício normalmente.
              </p>
            </div>
            <div className="bg-zinc-950/80 border border-zinc-800 rounded-2xl p-4 sm:p-5 text-left space-y-2.5 text-sm sm:text-base font-semibold text-zinc-100 max-w-lg mx-auto">
              <div className="flex items-center gap-2.5"><Check size={17} className="text-yellow-400 shrink-0" /><span>👑 Resistência No Samba (Claves de samba interativas)</span></div>
              <div className="flex items-center gap-2.5"><Check size={17} className="text-yellow-400 shrink-0" /><span>👑 Resistência Progressiva (10 estudos progressivos)</span></div>
              <div className="flex items-center gap-2.5"><Check size={17} className="text-yellow-400 shrink-0" /><span>👑 Inward Paradiddles (9 estudos)</span></div>
              <div className="flex items-center gap-2.5"><Check size={17} className="text-yellow-400 shrink-0" /><span>👑 Stick Control (Todas as atividades do livro de forma interativa)</span></div>
              <div className="flex items-center gap-2.5"><Check size={17} className="text-yellow-400 shrink-0" /><span>👑 Criador de Partitura (Para PC)</span></div>
              <div className="flex items-center gap-2.5"><Check size={17} className="text-yellow-400 shrink-0" /><span>👑 Play-Along IA (Tire a bateria da música)</span></div>
              <div className="flex items-center gap-2.5"><Check size={17} className="text-yellow-400 shrink-0" /><span>👑 Pozzoli Rítmico (Todas as atividades do livro de forma interativa)</span></div>
              <div className="flex items-center gap-2.5"><Check size={17} className="text-yellow-400 shrink-0" /><span>👑 Memória Ritmica</span></div>
              <div className="flex items-center gap-2.5"><Check size={17} className="text-yellow-400 shrink-0" /><span>👑 Desafio Ritmico</span></div>
              <div className="flex items-center gap-2.5"><Check size={17} className="text-yellow-400 shrink-0" /><span>👑 Eco Rítmico (Ouça e Repita • Ritmos infinitos)</span></div>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
              <a
                href={PRO_CHECKOUT_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 bg-yellow-500 hover:bg-yellow-400 text-black font-black text-sm px-5 py-3 rounded-xl shadow-lg shadow-yellow-500/20 transition-colors"
              >
                <Crown size={16} />
                <span>QUERO AVANÇAR!</span>
                <ArrowUpRight size={16} />
              </a>
            </div>
          </div>
        ) : (
          <EchoPlayingView />
        )
      ) : activeCategory === 'goals' ? (
        <BonusView mode="goals" onNavigateToStudies={() => setActiveCategory('rudiments')} />
      ) : activeCategory !== 'schedules' ? (
        <>
          <div className="space-y-6">
            {activeCategory === 'favorites' && favoriteStudies.length === 0 && (
              <div className="bg-zinc-900 border border-zinc-800 rounded-3xl p-8 sm:p-12 flex flex-col items-center justify-center text-center shadow-lg">
                <Heart size={48} className="text-zinc-700 mb-4" />
                <h3 className="text-xl sm:text-2xl font-black text-white mb-2">Nenhum estudo favoritado</h3>
                <p className="text-zinc-400 max-w-md">
                  Você ainda não favoritou nenhum estudo. Navegue pelas outras categorias e clique no ícone de coração para salvar seus estudos favoritos aqui.
                </p>
              </div>
            )}
            {activeCategory === 'favorites' && (() => {
              const favReading = READING_EXERCISES.find(r => r.id === selectedRudimentId);
              if (favReading) {
                return (
                  <ReadingInteractiveView
                    key={favReading.id}
                    items={[favReading]}
                    badge="FAVORITO"
                    favoriteIds={favoriteStudies}
                    onToggleFavorite={toggleFavorite}
                  />
                );
              }
              const favPoly =
                WARMUP_EXERCISES.find(w => w.id === selectedRudimentId) ||
                POLYRHYTHM_EXERCISES.find(p => p.id === selectedRudimentId);
              if (favPoly) {
                return (
                  <PolyrhythmInteractiveView
                    key={favPoly.id}
                    items={[favPoly]}
                    badge="FAVORITO"
                    favoriteIds={favoriteStudies}
                    onToggleFavorite={toggleFavorite}
                  />
                );
              }
              const favScore =
                PAS_40_RUDIMENTS.find(r => r.id === selectedRudimentId) ||
                PARADIDDLES_SINGLES_STUDIES.find(r => r.id === selectedRudimentId) ||
                INWARD_PARADIDDLES_STUDIES.find(r => r.id === selectedRudimentId) ||
                ENDURANCE_STUDIES.find(r => r.id === selectedRudimentId) ||
                SAMBA_ENDURANCE_STUDIES.find(r => r.id === selectedRudimentId);
              if (favScore) {
                const isParadiddleSingle = PARADIDDLES_SINGLES_STUDIES.some(r => r.id === favScore.id);
                const isInward = INWARD_PARADIDDLES_STUDIES.some(r => r.id === favScore.id);
                const isEndurance =
                  ENDURANCE_STUDIES.some(r => r.id === favScore.id) ||
                  SAMBA_ENDURANCE_STUDIES.some(r => r.id === favScore.id);
                const isSambaEndurance = SAMBA_ENDURANCE_STUDIES.some(r => r.id === favScore.id);
                return (
                  <Rudiments40ScoreView
                    key={favScore.id}
                    items={[favScore]}
                    theme={isSambaEndurance ? 'samba' : isParadiddleSingle ? 'paradiddles' : isInward ? 'inward' : isEndurance ? 'endurance' : 'rudiments'}
                    singleLineStaff={isSambaEndurance}
                    soundInstrument={isSambaEndurance ? 'hihat' : 'snare'}
                    favoriteIds={favoriteStudies}
                    onToggleFavorite={toggleFavorite}
                  />
                );
              }
              const favWilcoxon = WILCOXON_SOLOS.find(s => s.id === selectedRudimentId);
              if (favWilcoxon) {
                return (
                  <WilcoxonSolosView
                    key={favWilcoxon.id}
                    favoriteIds={favoriteStudies}
                    onToggleFavorite={toggleFavorite}
                  />
                );
              }
              return null;
            })()}
            {(activeCategory === 'favorites' ? ALL_STUDIES.filter(s => favoriteStudies.includes(s.id)) : activeCategory === 'polyrhythms' ? POLYRHYTHMS : READING)
              .filter(r => r.id === selectedRudimentId)
              .map(rudiment => {
                if (rudiment.mxlUrl) {
                  return (
                    <SheetMusicViewer
                      key={rudiment.id}
                      scoreUrl={rudiment.mxlUrl}
                      audioUrl={rudiment.audioUrl}
                      currentBpm={playbackRates[rudiment.id] ? Math.round((rudiment.baseBpm || 60) * playbackRates[rudiment.id]) : (rudiment.baseBpm || 60)}
                      baseBpm={rudiment.baseBpm || 60}
                      sticking={rudiment.sticking}
                      accents={rudiment.accents}
                      isStudied={studiedExercises.includes(rudiment.id)}
                      onToggleStudied={() => toggleStudied(rudiment.id)}
                      isDownloaded={downloadedIds.has(rudiment.id)}
                      downloadProgress={downloadProgress[rudiment.id]}
                      onToggleDownload={() => handleToggleMediaDownload(rudiment)}
                      isFavorite={favoriteStudies.includes(rudiment.id)}
                      onToggleFavorite={() => toggleFavorite(rudiment.id)}
                      onDecreaseBpm={() => handleAdjustBpm(rudiment, 'decrease', rudiment.baseBpm || 60)}
                      onIncreaseBpm={() => handleAdjustBpm(rudiment, 'increase', rudiment.baseBpm || 60)}
                      onResetBpm={() => {
                        setPlaybackRates(prev => ({ ...prev, [rudiment.id]: 1 }));
                      }}
                    />
                  );
                }

                // Calculate which note should be highlighted
                let activeNoteIndex = -1;

                if (rudiment.visualizer && activeId === rudiment.id && isPlaying) {
                  const timePerNote = 60 / rudiment.visualizer.bpm / rudiment.visualizer.notesPerBeat;
                  const timeSinceStart = currentTime - rudiment.visualizer.offsetSeconds;
                  if (timeSinceStart >= 0) {
                    activeNoteIndex = Math.floor(timeSinceStart / timePerNote);
                  }
                }

                return (
                  <div
                    key={rudiment.id}
                    className="rounded-3xl p-5 sm:p-6 flex flex-col space-y-5 shadow-lg bg-zinc-900 border border-zinc-800"
                  >
                    <div className="flex justify-between items-center gap-2">
                      <div className="flex items-center gap-2 sm:gap-3">
                        <button
                          onClick={() => toggleFavorite(rudiment.id)}
                          className="text-zinc-500 hover:text-red-500 transition-colors"
                          title="Adicionar aos favoritos"
                        >
                          <Heart size={24} className={favoriteStudies.includes(rudiment.id) ? "fill-red-500 text-red-500" : ""} />
                        </button>
                        <h3 className="text-base sm:text-xl font-black text-white leading-tight">{rudiment.name}</h3>
                      </div>
                      <div className="flex items-center gap-2 flex-wrap justify-end">
                        {(rudiment.videoUrl || rudiment.audioUrl) && (
                          <button
                            onClick={() => handleToggleMediaDownload(rudiment)}
                            disabled={downloadProgress[rudiment.id] !== undefined}
                            className={`px-3 py-1.5 rounded-lg text-sm font-bold transition-all flex items-center space-x-1.5 ${downloadedIds.has(rudiment.id)
                              ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/50 hover:bg-red-500/20 hover:text-red-400 hover:border-red-500/50'
                              : 'bg-zinc-800 text-zinc-400 border border-zinc-700 hover:text-yellow-400'
                              }`}
                            title={downloadedIds.has(rudiment.id) ? "Salvo offline (Clique para remover)" : "Baixar para offline"}
                          >
                            {downloadProgress[rudiment.id] !== undefined ? (
                              <>
                                <Loader2 size={16} className="animate-spin text-yellow-500" />
                                <span className="text-xs font-mono text-yellow-400">{downloadProgress[rudiment.id]}%</span>
                              </>
                            ) : downloadedIds.has(rudiment.id) ? (
                              <>
                                <Check size={16} className="text-emerald-400" />
                                <span>Offline</span>
                              </>
                            ) : (
                              <>
                                <Download size={16} />
                                <span>Baixar para offline</span>
                              </>
                            )}
                          </button>
                        )}

                        <button
                          onClick={() => toggleStudied(rudiment.id)}
                          className={`px-3 py-1.5 rounded-lg text-sm font-bold transition-colors ${studiedExercises.includes(rudiment.id)
                            ? 'bg-green-500/20 text-green-500 border border-green-500/50'
                            : 'bg-zinc-800 text-zinc-400 border border-zinc-700 hover:text-white'
                            }`}
                        >
                          {studiedExercises.includes(rudiment.id) ? 'Estudado ✓' : 'Estudado'}
                        </button>
                      </div>
                    </div>

                    {/* Notice when video finishes */}
                    {endedVideoIds[rudiment.id] && (
                      <div className="w-full bg-gradient-to-r from-red-950/90 via-red-900/90 to-red-950/90 border-2 border-red-500/80 rounded-2xl p-4 sm:p-5 shadow-[0_0_25px_rgba(239,68,68,0.4)] flex flex-col sm:flex-row items-center justify-between gap-4 animate-in fade-in slide-in-from-top-4 duration-300">
                        <div className="flex items-center space-x-3 text-center sm:text-left">
                          <div className="w-10 h-10 rounded-full bg-red-500/20 border border-red-500/40 flex items-center justify-center shrink-0 mx-auto sm:mx-0">
                            <Activity className="text-red-400 animate-pulse" size={22} />
                          </div>
                          <div>
                            <p className="text-white font-extrabold text-sm sm:text-base tracking-tight leading-snug drop-shadow-md">
                              Agora que você decorou o rudimento, clique no metrônomo e siga seus estudos!
                            </p>
                          </div>
                        </div>

                        <button
                          onClick={() => {
                            const currentRate = playbackRates[rudiment.id] || 1;
                            const baseBpm = getCurrentBaseBpm(rudiment, activeId === rudiment.id ? currentTime : 0);
                            const targetBpm = Math.round(baseBpm * currentRate);
                            handleToggleMetronome(targetBpm);
                          }}
                          className="shrink-0 bg-green-500 hover:bg-green-400 text-black font-black px-5 py-3 rounded-xl flex items-center space-x-2 text-sm sm:text-base transition-all transform hover:scale-105 active:scale-95 shadow-[0_0_20px_rgba(34,197,94,0.4)] uppercase tracking-wider cursor-pointer"
                        >
                          {(engine && (isMetronomePlaying || engine.getIsPlaying())) ? (
                            <>
                              <Square size={20} fill="currentColor" />
                              <span>Parar Metrônomo</span>
                            </>
                          ) : (
                            <>
                              <Activity size={20} />
                              <span>Tocar Metrônomo</span>
                            </>
                          )}
                        </button>
                      </div>
                    )}

                    {/* Media Container */}
                    <div className="w-full bg-black rounded-2xl overflow-hidden flex items-center justify-center border border-zinc-800/50 relative group p-0 sm:p-2">
                      <div id={`media-container-${rudiment.id}`} className={rudiment.containerClassName || "relative w-full max-w-4xl overflow-hidden rounded-xl bg-white flex items-center justify-center aspect-[16/6] sm:aspect-[16/4.5]"}>
                        {rudiment.videoUrl ? (
                          <>
                            <video
                              id={`video-${rudiment.id}`}
                              src={getActiveVideoSrc(rudiment)}
                              className={rudiment.videoClassName || "w-full h-full block pointer-events-none object-cover scale-[1.35] sm:scale-[1.25]"}
                              playsInline
                              preload="auto"
                              loop={false}
                              onLoadStart={(e) => {
                                if (e.currentTarget.readyState < 2 && activeId !== rudiment.id) {
                                  setVideoLoadingStates(prev => ({ ...prev, [rudiment.id]: true }));
                                }
                              }}
                              onWaiting={(e) => {
                                if (e.currentTarget.readyState < 2 && activeId !== rudiment.id) {
                                  setVideoLoadingStates(prev => ({ ...prev, [rudiment.id]: true }));
                                }
                              }}
                              onCanPlay={() => setVideoLoadingStates(prev => ({ ...prev, [rudiment.id]: false }))}
                              onPlaying={() => setVideoLoadingStates(prev => ({ ...prev, [rudiment.id]: false }))}
                              onSeeked={() => setVideoLoadingStates(prev => ({ ...prev, [rudiment.id]: false }))}
                              onTimeUpdate={(e) => {
                                const video = e.currentTarget;
                                if (activeId === rudiment.id) {
                                  setCurrentTime(video.currentTime);
                                }
                                const isLoopEnabled = loopStates[rudiment.id] ?? false;
                                const startPoint = getExerciseLoopStartTime(rudiment);

                                if (video.currentTime >= startPoint && !hasPassedCountIn[rudiment.id]) {
                                  setHasPassedCountIn(prev => ({ ...prev, [rudiment.id]: true }));
                                }

                                if (isLoopEnabled && video.duration > 0 && activeId === rudiment.id && !video.paused) {
                                  const endPoint = getExerciseLoopEndTime(rudiment, video.duration);
                                  if (video.currentTime >= endPoint) {
                                    console.log(`[LOOP] timeupdate seek trigger at ${video.currentTime}s -> jumping to ${startPoint}s`);
                                    video.currentTime = startPoint;
                                    console.log(`[LOOP] SEEK TEST requested: ${startPoint} actual: ${video.currentTime}`);
                                  }
                                }
                              }}
                              onPlay={(e) => {
                                setActiveId(rudiment.id);
                                setIsPlaying(true);
                                setVideoLoadingStates(prev => ({ ...prev, [rudiment.id]: false }));
                                setEndedVideoIds(prev => ({ ...prev, [rudiment.id]: false }));
                                audioRef.current?.pause();
                                const rate = playbackRates[rudiment.id] || 1;
                                e.currentTarget.playbackRate = rate;
                                applyMediaPitchPreservation(e.currentTarget);
                              }}
                              onPause={() => {
                                if (activeId === rudiment.id) setIsPlaying(false);
                              }}
                              onEnded={(e) => {
                                handleVideoEnded(e.currentTarget, rudiment);
                              }}
                            />
                            {/* Loading Indicator Overlay */}
                            {videoLoadingStates[rudiment.id] && (
                              <div className="absolute inset-0 bg-black/80 backdrop-blur-sm z-30 flex flex-col items-center justify-center space-y-3 animate-in fade-in duration-200">
                                <div className="p-3 bg-yellow-500/10 rounded-full border border-yellow-500/30">
                                  <Loader2 className="w-8 h-8 text-yellow-400 animate-spin" />
                                </div>
                                <span className="text-xs sm:text-sm font-black text-yellow-300 tracking-widest uppercase">
                                  Carregando...
                                </span>
                              </div>
                            )}
                            {rudiment.overlays && rudiment.overlays.map((overlay, idx) => {
                              const effectiveTime = activeId === rudiment.id ? currentTime : 0;
                              const shouldShow =
                                (overlay.showAfter === undefined || effectiveTime >= overlay.showAfter) &&
                                (overlay.hideAfter === undefined || effectiveTime < overlay.hideAfter);

                              if (!shouldShow) return null;

                              return (
                                <div key={idx} className={overlay.positionClassName}>
                                  {overlay.text}
                                </div>
                              );
                            })}
                          </>
                        ) : rudiment.imageUrl ? (
                          <>
                            <img
                              src={rudiment.imageUrl}
                              alt={`Partitura de ${rudiment.name}`}
                              className="w-full h-auto block rounded-xl"
                              referrerPolicy="no-referrer"
                            />
                            {/* Visualizer Overlay */}
                            {rudiment.visualizer && activeId === rudiment.id && isPlaying && (
                              <div className="absolute top-0 left-0 w-full h-full pointer-events-none">
                                {rudiment.visualizer.notes.map((note, index) => {
                                  const isActive = index === activeNoteIndex;
                                  return (
                                    <div
                                      key={index}
                                      className={`absolute w-4 h-4 sm:w-6 sm:h-6 rounded-full -ml-2 -mt-2 sm:-ml-3 sm:-mt-3 transition-all duration-75 shadow-lg ${isActive
                                        ? 'bg-yellow-500 scale-100 opacity-90 shadow-yellow-500/50'
                                        : 'bg-yellow-500/0 scale-50 opacity-0'
                                        }`}
                                      style={{ left: `${note.x}%`, top: `${note.y}%` }}
                                    />
                                  );
                                })}
                              </div>
                            )}
                          </>
                        ) : (
                          <div className="min-h-[120px] flex items-center justify-center">
                            <span className="text-zinc-500 text-sm font-medium uppercase tracking-wider">Imagem não disponível</span>
                          </div>
                        )}
                      </div>
                      {countdown !== null && activeId === rudiment.id && (
                        <div className="absolute inset-0 z-10 flex items-center justify-center bg-black/60 backdrop-blur-sm rounded-2xl">
                          <span className="text-white text-8xl font-black animate-pulse">{countdown}</span>
                        </div>
                      )}
                    </div>



                    {/* Controls */}
                    <div className="flex flex-col sm:flex-row items-center justify-between gap-4 mt-4">
                      {/* BPM Control */}
                      <div className="flex flex-col sm:flex-row items-center gap-3 w-full sm:w-auto">
                        <div className="flex items-center space-x-3 bg-zinc-800/50 rounded-full px-4 py-2 w-full sm:w-auto justify-center">
                          <span className="text-xs font-bold text-zinc-500 uppercase tracking-wider mr-2">Andamento</span>
                          <button
                            onPointerDown={(e) => {
                              e.preventDefault();
                              try { (e.target as HTMLElement).setPointerCapture(e.pointerId); } catch (err) { }
                              handleAdjustBpm(rudiment, 'decrease', getCurrentBaseBpm(rudiment, activeId === rudiment.id ? currentTime : 0));
                            }}
                            onPointerUp={(e) => {
                              try { (e.target as HTMLElement).releasePointerCapture(e.pointerId); } catch (err) { }
                              stopAdjusting();
                            }}
                            onPointerLeave={stopAdjusting}
                            onPointerCancel={stopAdjusting}
                            onContextMenu={(e) => e.preventDefault()}
                            className="p-1 text-zinc-400 hover:text-white disabled:opacity-30 transition-all select-none touch-none touch-manipulation cursor-pointer active:scale-90"
                            disabled={Math.round(getCurrentBaseBpm(rudiment, activeId === rudiment.id ? currentTime : 0) * (playbackRates[rudiment.id] || 1)) <= 40}
                            title="Diminuir BPM"
                          >
                            <Minus size={20} />
                          </button>
                          <span className="text-sm font-bold text-yellow-400 w-16 text-center select-none font-mono">{Math.round(getCurrentBaseBpm(rudiment, activeId === rudiment.id ? currentTime : 0) * (playbackRates[rudiment.id] || 1))} BPM</span>
                          <button
                            onPointerDown={(e) => {
                              e.preventDefault();
                              try { (e.target as HTMLElement).setPointerCapture(e.pointerId); } catch (err) { }
                              handleAdjustBpm(rudiment, 'increase', getCurrentBaseBpm(rudiment, activeId === rudiment.id ? currentTime : 0));
                            }}
                            onPointerUp={(e) => {
                              try { (e.target as HTMLElement).releasePointerCapture(e.pointerId); } catch (err) { }
                              stopAdjusting();
                            }}
                            onPointerLeave={stopAdjusting}
                            onPointerCancel={stopAdjusting}
                            onContextMenu={(e) => e.preventDefault()}
                            className="p-1 text-zinc-400 hover:text-white disabled:opacity-30 transition-all select-none touch-none touch-manipulation cursor-pointer active:scale-90"
                            disabled={Math.round(getCurrentBaseBpm(rudiment, activeId === rudiment.id ? currentTime : 0) * (playbackRates[rudiment.id] || 1)) >= 240}
                            title="Aumentar BPM"
                          >
                            <Plus size={20} />
                          </button>
                        </div>
                      </div>

                      {/* Play Button & Loop Control */}
                      <div className="flex flex-wrap items-center gap-3 w-full sm:w-auto justify-center sm:justify-end">
                        <button
                          onClick={() => togglePlay(rudiment)}
                          className={`px-6 py-3 rounded-full flex items-center space-x-2 font-bold transition-all transform hover:scale-105 active:scale-95 shadow-lg w-full sm:w-auto justify-center ${activeId === rudiment.id && isPlaying
                            ? 'bg-red-500 text-white shadow-red-500/20'
                            : 'bg-yellow-500 text-black shadow-yellow-500/20'
                            }`}
                        >
                          {activeId === rudiment.id && isPlaying ? (
                            <>
                              <Square size={20} fill="currentColor" />
                              <span>Parar Áudio</span>
                            </>
                          ) : (
                            <>
                              <Play size={20} fill="currentColor" />
                              <span>Ouvir Exemplo</span>
                            </>
                          )}
                        </button>

                        {rudiment.prolongedVideoUrl && (
                          <button
                            onClick={() => {
                              stopAllPlayback();
                              setSelectedProlongedRudiment(rudiment);
                            }}
                            className="px-5 py-3 rounded-full flex items-center space-x-2 font-bold bg-zinc-800 text-amber-400 border border-amber-500/50 hover:bg-amber-500/10 transition-all transform hover:scale-105 active:scale-95 shadow-lg w-full sm:w-auto justify-center cursor-pointer"
                          >
                            <Clock size={20} className="text-amber-400" />
                            <span>Treino Guiado</span>
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
          </div>

          {/* Promotional Banner */}
          <div className="mt-8 mb-12 shrink-0 bg-gradient-to-r from-yellow-500/10 to-yellow-600/10 border border-yellow-500/20 rounded-3xl p-6 sm:p-8 flex flex-col sm:flex-row items-center justify-between gap-6 relative overflow-hidden">
            <div className="absolute top-0 right-0 -mt-4 -mr-4 w-32 h-32 bg-yellow-500/20 rounded-full blur-3xl pointer-events-none"></div>
            <div className="absolute bottom-0 left-0 -mb-4 -ml-4 w-24 h-24 bg-yellow-500/20 rounded-full blur-2xl pointer-events-none"></div>

            <div className="relative z-10 flex-1 text-center sm:text-left w-full">
              <h3 className="text-xl sm:text-2xl font-black text-white mb-2">Quer aprender sobre: Baião, Samba, Maracatu, Frevo, Forró, Xote e muito mais?</h3>
              <p className="text-zinc-300 text-sm sm:text-base max-w-xl mx-auto sm:mx-0 break-words mt-3">
                Transforme sua forma de tocar bateria com metodologia comprovada e prática.
              </p>
            </div>

            <div className="relative z-10 shrink-0">
              <a
                href="https://darlanmarley.com"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center bg-green-500 text-black font-bold px-6 py-2.5 text-sm rounded-lg hover:bg-green-400 transition-all hover:scale-105 active:scale-95 shadow-[0_0_15px_rgba(34,197,94,0.3)]"
              >
                Saiba Mais
              </a>
            </div>
          </div>
        </>
      ) : isCreatingSchedule ? (
        <div className="bg-zinc-900 border border-zinc-800 rounded-3xl p-5 sm:p-6 shadow-lg">
          <div className="flex justify-between items-center mb-6">
            <h3 className="text-xl font-black text-white">{formData.id ? 'Editar Cronograma' : 'Novo Cronograma'}</h3>
            <button onClick={() => setIsCreatingSchedule(false)} className="text-zinc-400 hover:text-white transition-colors bg-zinc-800 p-2 rounded-full">
              <X size={20} />
            </button>
          </div>

          {formError && (
            <div className="bg-red-500/10 border border-red-500/20 text-red-500 px-4 py-3 rounded-xl mb-6 text-sm font-bold">
              {formError}
            </div>
          )}

          <div className="space-y-4 mb-8">
            <div>
              <label className="block text-xs font-bold text-zinc-400 uppercase tracking-wider mb-2">Título do Cronograma</label>
              <input
                className="w-full bg-black border border-zinc-800 rounded-xl p-4 text-white focus:outline-none focus:border-yellow-500 transition-colors"
                placeholder="Ex: Treino de Velocidade"
                value={formData.title}
                onChange={e => setFormData({ ...formData, title: e.target.value })}
              />
            </div>
            <div className="flex flex-col sm:flex-row gap-4">
              <div className="flex-1">
                <label className="block text-xs font-bold text-zinc-400 uppercase tracking-wider mb-2">Nível</label>
                <input
                  className="w-full bg-black border border-zinc-800 rounded-xl p-4 text-white focus:outline-none focus:border-yellow-500 transition-colors"
                  placeholder="Ex: Iniciante"
                  value={formData.level}
                  onChange={e => setFormData({ ...formData, level: e.target.value })}
                />
              </div>
              <div className="flex-1">
                <label className="block text-xs font-bold text-zinc-400 uppercase tracking-wider mb-2">Duração Total</label>
                <input
                  className="w-full bg-black border border-zinc-800 rounded-xl p-4 text-white focus:outline-none focus:border-yellow-500 transition-colors"
                  placeholder="Ex: 30 min"
                  value={formData.totalDuration}
                  onChange={e => setFormData({ ...formData, totalDuration: e.target.value })}
                />
              </div>
            </div>
          </div>

          <div className="space-y-4 mb-8">
            <div className="flex items-center justify-between mb-2">
              <h4 className="text-white font-bold uppercase tracking-wider text-sm">Exercícios</h4>
              <span className="text-zinc-500 text-xs font-bold">{formData.items.length} itens</span>
            </div>

            {formData.items.map((item, idx) => (
              <div key={idx} className="bg-black/50 border border-zinc-800 rounded-2xl p-4 relative group">
                <button
                  onClick={() => {
                    const newItems = [...formData.items];
                    newItems.splice(idx, 1);
                    setFormData({ ...formData, items: newItems });
                  }}
                  className="absolute top-4 right-4 text-zinc-500 hover:text-red-500 transition-colors bg-zinc-900 p-2 rounded-lg"
                  title="Remover exercício"
                >
                  <Trash2 size={16} />
                </button>

                <div className="pr-12 space-y-3">
                  <div className="flex flex-col sm:flex-row gap-3">
                    <div className="flex-[2]">
                      <input
                        className="w-full bg-zinc-900 border border-zinc-800 rounded-lg p-3 text-white text-sm focus:outline-none focus:border-yellow-500 transition-colors"
                        placeholder="Nome do exercício"
                        value={item.name}
                        onChange={e => {
                          const newItems = [...formData.items];
                          newItems[idx].name = e.target.value;
                          setFormData({ ...formData, items: newItems });
                        }}
                      />
                    </div>
                    <div className="flex-1">
                      <input
                        className="w-full bg-zinc-900 border border-zinc-800 rounded-lg p-3 text-white text-sm focus:outline-none focus:border-yellow-500 transition-colors"
                        placeholder="Duração (ex: 5 min)"
                        value={item.duration}
                        onChange={e => {
                          const newItems = [...formData.items];
                          newItems[idx].duration = e.target.value;
                          setFormData({ ...formData, items: newItems });
                        }}
                      />
                    </div>
                  </div>
                  <textarea
                    className="w-full bg-zinc-900 border border-zinc-800 rounded-lg p-3 text-white text-sm min-h-[80px] focus:outline-none focus:border-yellow-500 transition-colors resize-none"
                    placeholder="Descrição / Foco do exercício"
                    value={item.description}
                    onChange={e => {
                      const newItems = [...formData.items];
                      newItems[idx].description = e.target.value;
                      setFormData({ ...formData, items: newItems });
                    }}
                  />
                </div>
              </div>
            ))}

            <button
              onClick={() => setFormData({ ...formData, items: [...formData.items, { name: '', duration: '', description: '' }] })}
              className="w-full py-4 border-2 border-dashed border-zinc-800 text-zinc-400 rounded-2xl hover:text-white hover:border-zinc-600 hover:bg-zinc-800/30 flex items-center justify-center gap-2 font-bold transition-all"
            >
              <Plus size={20} /> Adicionar Exercício
            </button>
          </div>

          <button
            onClick={handleSaveSchedule}
            className="w-full bg-yellow-500 text-black font-black py-4 rounded-xl flex items-center justify-center gap-2 hover:bg-yellow-400 transition-transform active:scale-95 shadow-lg shadow-yellow-500/20"
          >
            <Save size={20} /> Salvar Cronograma
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-6">
            <div className="bg-yellow-500/10 border border-yellow-500/20 rounded-2xl p-4 flex-1 w-full">
              <h3 className="text-yellow-500 font-bold flex items-center gap-2 mb-2">
                <Clock size={20} />
                Organize seus estudos
              </h3>
              <p className="text-zinc-400 text-sm">
                Crie sua própria rotina personalizada.
              </p>
            </div>
            <button
              onClick={() => {
                setFormData({ id: '', title: '', level: '', totalDuration: '', items: [] });
                setIsCreatingSchedule(true);
              }}
              className="bg-yellow-500 text-black font-black py-3 px-5 rounded-xl flex items-center justify-center gap-2 hover:bg-yellow-400 transition-transform active:scale-95 shadow-lg shadow-yellow-500/20 w-full sm:w-auto whitespace-nowrap"
            >
              <Plus size={20} />
              Novo Cronograma
            </button>
          </div>

          {customSchedules.length === 0 ? (
            <div className="text-center py-12 bg-zinc-900/50 border border-zinc-800/50 rounded-2xl">
              <Clock className="mx-auto h-12 w-12 text-zinc-600 mb-4" />
              <h3 className="text-lg font-bold text-white mb-2">Nenhum cronograma criado</h3>
              <p className="text-zinc-400 text-sm max-w-md mx-auto">
                Você ainda não tem nenhum cronograma personalizado. Clique em "Novo Cronograma" para criar sua primeira rotina de estudos.
              </p>
            </div>
          ) : (
            customSchedules.map((schedule) => {
              const isExpanded = expandedScheduleId === schedule.id;
              const isCustom = schedule.id.startsWith('custom-');

              return (
                <div
                  key={schedule.id}
                  className={`bg-zinc-900 border transition-colors rounded-2xl overflow-hidden ${isExpanded ? 'border-yellow-500/50' : 'border-zinc-800 hover:border-zinc-700'}`}
                >
                  <div className="w-full flex items-center justify-between p-5">
                    <button
                      onClick={() => setExpandedScheduleId(isExpanded ? null : schedule.id)}
                      className="flex-1 text-left pr-4"
                    >
                      <div className="flex items-center gap-3 mb-1">
                        <h3 className="text-lg font-black text-white">{schedule.title}</h3>
                      </div>
                      <div className="flex items-center gap-3 text-xs font-bold uppercase tracking-wider">
                        <span className="text-yellow-500">{schedule.level}</span>
                        <span className="text-zinc-600">•</span>
                        <span className="text-zinc-400 flex items-center gap-1">
                          <Clock size={14} />
                          {schedule.totalDuration}
                        </span>
                      </div>
                    </button>

                    <div className="flex items-center gap-2">
                      {isCustom && (
                        <div className="flex items-center gap-1 mr-2 bg-black/50 p-1 rounded-lg border border-zinc-800/50">
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              setFormData(schedule);
                              setIsCreatingSchedule(true);
                            }}
                            className="p-2 text-zinc-400 hover:text-white hover:bg-zinc-800 rounded-md transition-colors"
                            title="Editar"
                          >
                            <Edit2 size={16} />
                          </button>

                          {deletingId === schedule.id ? (
                            <div className="flex items-center gap-1 px-1">
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setCustomSchedules(prev => prev.filter(s => s.id !== schedule.id));
                                  setDeletingId(null);
                                }}
                                className="text-white font-bold text-xs bg-red-500 hover:bg-red-600 px-3 py-2 rounded-md transition-colors"
                              >
                                Excluir
                              </button>
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setDeletingId(null);
                                }}
                                className="text-zinc-300 font-bold text-xs bg-zinc-700 hover:bg-zinc-600 px-3 py-2 rounded-md transition-colors"
                              >
                                Cancelar
                              </button>
                            </div>
                          ) : (
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                setDeletingId(schedule.id);
                              }}
                              className="p-2 text-zinc-400 hover:text-red-500 hover:bg-red-500/10 rounded-md transition-colors"
                              title="Excluir"
                            >
                              <Trash2 size={16} />
                            </button>
                          )}
                        </div>
                      )}
                      <button
                        onClick={(e) => handleDownloadPDF(schedule, e)}
                        className="p-2 text-zinc-400 hover:text-yellow-500 hover:bg-yellow-500/10 rounded-md transition-colors"
                        title="Baixar PDF"
                      >
                        <Download size={20} />
                      </button>
                      <button
                        onClick={() => setExpandedScheduleId(isExpanded ? null : schedule.id)}
                        className={`text-zinc-500 transition-transform p-1 ${isExpanded ? 'rotate-180' : ''}`}
                      >
                        <ChevronDown size={24} />
                      </button>
                    </div>
                  </div>

                  {isExpanded && (
                    <div className="px-5 pb-5 pt-2 border-t border-zinc-800/50">
                      <div className="space-y-3">
                        {schedule.items.length > 0 ? schedule.items.map((item, index) => {
                          const isCompleted = completedScheduleItems.includes(`${schedule.id}-${index}`);
                          return (
                            <div
                              key={index}
                              className={`bg-black/50 rounded-xl p-4 border transition-colors cursor-pointer ${isCompleted ? 'border-green-500/50 opacity-70' : 'border-zinc-800/50 hover:border-zinc-700'}`}
                              onClick={() => toggleScheduleItemCompletion(schedule.id, index)}
                            >
                              <div className="flex justify-between items-start mb-2">
                                <h4 className={`font-bold flex items-center gap-2 ${isCompleted ? 'text-green-500 line-through' : 'text-white'}`}>
                                  <button
                                    className="flex-shrink-0 transition-colors mr-1"
                                    onClick={(e) => { e.stopPropagation(); toggleScheduleItemCompletion(schedule.id, index); }}
                                  >
                                    {isCompleted ? (
                                      <CheckCircle2 className="text-green-500" size={24} />
                                    ) : (
                                      <Circle className="text-zinc-500 hover:text-zinc-300" size={24} />
                                    )}
                                  </button>
                                  <span className={`w-6 h-6 rounded-full flex items-center justify-center text-xs ${isCompleted ? 'bg-green-500/20 text-green-500' : 'bg-zinc-800 text-zinc-400'}`}>
                                    {index + 1}
                                  </span>
                                  {item.name}
                                </h4>
                                {item.duration && (
                                  <span className="text-yellow-500 text-xs font-bold bg-yellow-500/10 px-2 py-1 rounded-md whitespace-nowrap mt-1">
                                    {item.duration}
                                  </span>
                                )}
                              </div>
                              {item.description && (
                                <p className={`${isCompleted ? 'text-green-500/70' : 'text-zinc-400'} text-sm pl-11`}>
                                  {item.description}
                                </p>
                              )}
                            </div>
                          )
                        }) : (
                          <div className="text-center py-6 text-zinc-500 text-sm">
                            Nenhum exercício adicionado a este cronograma.
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              );
            }))}
        </div>
      )}

      {/* End of content */}
      {/* Modal Imersivo de Treino Prolongado 5 Min */}
      <ProlongedTrainingModal
        isOpen={!!selectedProlongedRudiment}
        onClose={() => setSelectedProlongedRudiment(null)}
        rudimentId={selectedProlongedRudiment?.id || ''}
        rudimentName={selectedProlongedRudiment?.name || ''}
        videoUrl={selectedProlongedRudiment?.prolongedVideoUrl || ''}
        baseBpm={selectedProlongedRudiment?.prolongedBaseBpm ?? selectedProlongedRudiment?.baseBpm}
        videoClassName={selectedProlongedRudiment?.videoClassName}
        isStudied={selectedProlongedRudiment ? studiedExercises.includes(selectedProlongedRudiment.id) : false}
        onToggleStudied={() => selectedProlongedRudiment && toggleStudied(selectedProlongedRudiment.id)}
      />
    </div>
  );
}
