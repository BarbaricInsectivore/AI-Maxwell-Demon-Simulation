"""Rebuild the summary and figures from the saved trial records."""
import argparse
import csv
import io
from itertools import product
from pathlib import Path
from statistics import mean

ROOT = Path(__file__).parent
CUTOFFS = [200, 340, 500, 650]


def read(name):
    with (ROOT / name).open() as source:
        return [{key: x if key == 'direction' else float(x) if x else None for key, x in row.items()}
                for row in csv.DictReader(source)]


def audit(trials, extensions, transfers):
    def check_grid(rows, expected):
        actual = [(r['count'], r['seed'], r['cutoff_m_s'], r['time_ns']) for r in rows]
        assert sorted(actual) == sorted(expected), 'Missing, extra or duplicate checkpoint'

    seeds = [1, 2, 3, 4, 5, 42]
    check_grid(trials, list(product([320], seeds, CUTOFFS, [0, 10, 100, 500, 1000, 2000])) +
               list(product([8, 16], seeds, CUTOFFS, [0, 100, 1000, 10000, 20000])))
    check_grid(extensions, product([320], [42], CUTOFFS, [2000, 3000, 4000, 5000, 7500, 10000]))
    for r in trials + extensions:
        assert r['lyapunov_rises'] == 0
        assert 0 <= r['max_relative_drift'] < 1e-9
        total = r['count'] * 1.380649e-23 * 300 / (6.63352e-26 * r['cutoff_m_s']**2 / 2)
        assert abs(r['hot_share'] + r['cold_units']/total - 1) < 1e-9
        assert r['hot_n'] == r['count']/2 + r['a_to_b'] - r['b_to_a']
        assert abs(r['lyapunov_units'] - r['cold_units'] - r['hot_n']) < 1e-9
        assert 0 <= r['top_hot_share'] <= r['hot_share'] <= 1 + 1e-9
        if r['locked_ps'] is not None:
            assert r['last_pass_ps'] == r['locked_ps']
            assert r['hot_n'] == 1 and r['cold_units'] < 1
    # Independent restarts must match at the shared horizon. The drift
    # maximum depends on which earlier checkpoints were requested.
    shared = [r for r in trials if r['seed']==42 and r['time_ns']==2000]
    assert len(shared) == 4
    for r in shared:
        other, = [e for e in extensions if e['cutoff_m_s']==r['cutoff_m_s'] and e['time_ns']==2000]
        assert all(r[k] == other[k] for k in r if k != 'max_relative_drift')
    first, = [r for r in trials if r['count']==320 and r['time_ns']==0 and
              r['cutoff_m_s']==340 and r['seed']==42]
    previous = first['lyapunov_units']
    cold, hot, time = first['cold_units'], first['hot_n'], 0
    for e in transfers:
        assert time < e['time_ps'] <= 10000000
        time = e['time_ps']
        energy = e['energy_units']
        assert energy >= 0
        assert e['direction'] == ('A-B' if energy >= 1 else 'B-A')
        sign = 1 if e['direction'] == 'A-B' else -1
        hot += sign
        cold -= sign * energy
        assert e['hot_n'] == hot and abs(e['cold_units'] - cold) < 1e-8
        assert abs(e['lyapunov_units'] - cold - hot) < 1e-8
        assert abs(previous - e['lyapunov_units'] - abs(e['energy_units']-1)) < 1e-9
        previous = e['lyapunov_units']
    for r in extensions:
        if r['cutoff_m_s'] == 340:
            events = [e for e in transfers if e['time_ps'] <= r['time_ns']*1000]
            assert len(events) == r['a_to_b'] + r['b_to_a']
            assert abs(events[-1]['cold_units'] - r['cold_units']) < 1e-8


def summary(trials, check=False):
    endpoints = [r for r in trials if r['time_ns'] == (2000 if r['count'] == 320 else 20000)]
    assert len(endpoints) == 72
    table = []
    for n in [320, 16, 8]:
        for speed in CUTOFFS:
            rows = [r for r in endpoints if r['count'] == n and r['cutoff_m_s'] == speed]
            assert sorted(r['seed'] for r in rows) == [1, 2, 3, 4, 5, 42]
            table.append(dict(
                count=n, cutoff_m_s=speed, time_ns=int(rows[0]['time_ns']),
                ever_one=sum(r['first_one_ps'] is not None for r in rows),
                left_one=sum(r['exits_from_one'] > 0 for r in rows),
                end_one=sum(r['hot_n'] == 1 for r in rows),
                locked=sum(r['locked_ps'] is not None for r in rows),
                mean_cold_units=mean(r['cold_units'] for r in rows),
                mean_hot_share=mean(r['hot_share'] for r in rows),
                mean_top_hot_share=mean(r['top_hot_share'] for r in rows)))
    output = io.StringIO()
    writer = csv.DictWriter(output, fieldnames=table[0], lineterminator='\n')
    writer.writeheader()
    writer.writerows(table)
    path = ROOT / 'summary.csv'
    if check:
        assert path.read_text() == output.getvalue(), 'summary.csv differs from the trial records'
    else:
        with path.open('w', newline='') as f:
            f.write(output.getvalue())
    for key in ['a_to_b','b_to_a','cold_rises','lyapunov_rises','exits_from_one']:
        print(key, int(sum(r[key] for r in endpoints)))
    print('Minimum drop', min(r['min_drop_units'] for r in endpoints))
    print('Maximum relative drift', max(r['max_relative_drift'] for r in endpoints))
    print('Minimum full-size cold energy', min(r['min_cold_units'] for r in endpoints if r['count']==320))
    return table



def figures(table):
    import matplotlib.pyplot as plt

    ink, gray = '#17213c', '#525f78'
    orange, peach, blue, purple = '#c74423', '#ffd7ba', '#235bb2', '#6244d7'
    plt.rcParams.update({'svg.hashsalt': 'demon', 'font.size': 10.5, 'text.color': ink,
                         'axes.labelcolor': gray, 'xtick.color': gray, 'ytick.color': ink,
                         'axes.spines.top': False, 'axes.spines.left': False,
                         'axes.spines.right': False, 'axes.spines.bottom': False,
                         'xtick.major.size': 0, 'ytick.major.size': 0})
    fig, ax = plt.subplots(figsize=(7, 2.35))
    fig.subplots_adjust(left=.13, right=.965, bottom=.16, top=.82)
    labels = ['Fastest disk in B', 'Other disks in B', 'All disks in A']
    for i, r in enumerate(table[:4]):
        fastest, hot = r['mean_top_hot_share'], r['mean_hot_share']
        left = 0
        for part, color, label in zip((fastest, hot-fastest, 1-hot), (orange,peach,blue), labels):
            ax.barh(3-i, part, left=left, height=.65, color=color, label=label if i==0 else None)
            if part >= .105 or color == orange:
                ax.text(left+part/2, 3-i, f'{part:.1%}', ha='center', va='center',
                        weight='bold', color=ink if color == peach else 'white')
            left += part
    ax.set_yticks(range(4), [f'{s} m/s' for s in reversed(CUTOFFS)])
    ax.set_xticks([0,.25,.5,.75,1], ['0','25%','50%','75%','100%'])
    ax.set_xlim(0,1)
    ax.legend(ncol=3, loc='lower center', bbox_to_anchor=(.5,1.0), frameon=False, handlelength=1)
    fig.savefig(ROOT/'shares.svg', metadata={'Date':None})
    plt.close(fig)

    events = read('transfers.csv')
    times = [r['time_ps']/1e6 for r in events] + [10]
    fig, (top, bottom) = plt.subplots(2, 1, figsize=(7, 3.38), sharex=True)
    fig.subplots_adjust(left=.065, right=.97, bottom=.18, top=.89, hspace=.37)
    for ax, field, color, label in [(top,'hot_n',orange,'Particles in B'),
                                   (bottom,'cold_units',blue,'Cold energy x'),
                                   (bottom,'lyapunov_units',purple,'Lyapunov function L')]:
        values = [r[field] for r in events]
        ax.step(times, values + values[-1:], where='post', color=color, label=label, lw=1.7)
    for ax in (top,bottom):
        ax.set_axisbelow(True)
        ax.grid(axis='y', color='#e0e5ef')
        ax.set_xlim(1,10)
        ax.legend(loc='lower left', bbox_to_anchor=(0,1), borderaxespad=0, frameon=False,
                  ncol=2, handlelength=1.5, fontsize=10)
    top.set_ylim(.7,5.25)
    top.set_yticks([1,2,3,4,5])
    bottom.set_ylim(20,37)
    bottom.set_yticks([20,25,30,35])
    bottom.set_xlabel('Simulated time (µs)', labelpad=7)
    fig.savefig(ROOT/'trajectory.svg', metadata={'Date':None})
    plt.close(fig)


if __name__ == '__main__':
    if not __debug__:
        raise SystemExit('Python optimization disables the audit assertions. Run without -O.')
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--check', action='store_true',
                        help='Audit the committed records and summary without writing files or importing Matplotlib.')
    args = parser.parse_args()
    trials = read('trials.csv')
    audit(trials, read('extended.csv'), read('transfers.csv'))
    table = summary(trials, check=args.check)
    if args.check:
        print('Research audit passed')
    else:
        figures(table)
