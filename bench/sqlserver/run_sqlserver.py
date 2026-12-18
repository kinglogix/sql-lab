#!/usr/bin/env python3
"""Load both worlds into a real SQL Server and run every corpus item.   (runs in CI; needs a server on localhost:1433)

  BENCH_SA_PASSWORD=... python3 bench/sqlserver/run_sqlserver.py

Writes results/sqlserver.json  {id: {ok, error?, columns, rows, types}}  and results/sqlserver_meta.json.
Values are JSON-normalised: DECIMAL/MONEY as strings with the server's scale, float as number, BIT as 0/1,
DATE as YYYY-MM-DD, DATETIME as 'YYYY-MM-DD HH:MM:SS[.fff]'.
"""
import datetime, decimal, json, os, sys, time

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import build_ddl  # noqa: E402

PWD = os.environ['BENCH_SA_PASSWORD']
HOST, PORT = os.environ.get('BENCH_HOST', 'localhost'), int(os.environ.get('BENCH_PORT', '1433'))
DRIVER = os.environ.get('BENCH_DRIVER', 'pymssql')


def connect(db='master'):
    if DRIVER == 'pymssql':
        import pymssql
        return pymssql.connect(server=HOST, port=PORT, user='sa', password=PWD, database=db, autocommit=True,
                               login_timeout=30, timeout=120, charset='UTF-8')
    import pyodbc
    cs = (f'DRIVER={{ODBC Driver 18 for SQL Server}};SERVER={HOST},{PORT};UID=sa;PWD={PWD};DATABASE={db};'
          'TrustServerCertificate=yes;Encrypt=no')
    return pyodbc.connect(cs, autocommit=True, timeout=30)


def wait_for_server():
    global DRIVER
    for drv in dict.fromkeys([DRIVER, 'pyodbc' if DRIVER == 'pymssql' else 'pymssql']):
        DRIVER = drv
        last = None
        for i in range(60):
            try:
                c = connect()
                cur = c.cursor(); cur.execute('SELECT @@VERSION'); v = cur.fetchone()[0]; c.close()
                print(f'connected with {drv} after {i} retries:', v.splitlines()[0], flush=True)
                return v
            except Exception as e:  # noqa: BLE001
                last = e
                if isinstance(e, ImportError): break
                time.sleep(3)
        print(f'driver {drv} failed: {last!r}', flush=True)
    sys.exit('could not connect to SQL Server with any driver')


def run_batches(conn, script):
    cur = conn.cursor()
    batch = []
    for line in script.split('\n') + ['GO']:
        if line.strip().upper() == 'GO':
            text = '\n'.join(batch).strip()
            if text:
                cur.execute(text)
                while cur.nextset():  # make sure the batch finished
                    pass
            batch = []
        else:
            batch.append(line)


def norm(v):
    if v is None:
        return None
    if isinstance(v, bool):
        return int(v)
    if isinstance(v, decimal.Decimal):
        return format(v, 'f')
    if isinstance(v, float):
        return v
    if isinstance(v, int):
        return v
    if isinstance(v, datetime.datetime):
        s = v.isoformat(sep=' ')
        return s[:-3] if v.microsecond and s.endswith('000') else s
    if isinstance(v, (datetime.date, datetime.time)):
        return v.isoformat()
    if isinstance(v, (bytes, bytearray)):
        return '0x' + bytes(v).hex()
    return str(v)


def lit(s):
    return "N'" + s.replace("'", "''") + "'"


def main():
    version = wait_for_server()
    master = connect()
    for world, w in build_ddl.WORLDS.items():
        t = time.time()
        run_batches(master, build_ddl.build(world))
        print(f'loaded {world} -> {w["db"]} in {time.time() - t:.1f}s', flush=True)
    master.close()

    corpus = json.load(open(os.path.join(HERE, 'corpus.json'), encoding='utf-8'))
    conns = {}

    def conn_for(world):
        if world not in conns:
            conns[world] = connect(build_ddl.WORLDS[world]['db'])
        return conns[world]

    results = {}
    for it in corpus:
        res = {}
        try:
            cur = conn_for(it['world']).cursor()
            cur.execute(it['sql'])
            best = None
            while True:
                if cur.description:
                    best = ([d[0] for d in cur.description], [[norm(v) for v in r] for r in cur.fetchall()])
                if not cur.nextset():
                    break
            if best is None:
                best = ([], [])
            res = {'ok': True, 'columns': best[0], 'rows': best[1], 'types': None}
        except Exception as e:  # noqa: BLE001
            res = {'ok': False, 'error': ' '.join(str(e).split())[:400]}
            conns.pop(it['world'], None)  # fresh connection after an error
        if res['ok']:
            try:
                cur = conn_for(it['world']).cursor()
                cur.execute('SELECT system_type_name FROM sys.dm_exec_describe_first_result_set('
                            + lit(it['sql']) + ', NULL, 0) ORDER BY column_ordinal')
                res['types'] = [r[0] for r in cur.fetchall()]
            except Exception:  # noqa: BLE001
                res['types'] = None
        results[it['id']] = res

    os.makedirs(os.path.join(HERE, 'results'), exist_ok=True)
    json.dump(results, open(os.path.join(HERE, 'results', 'sqlserver.json'), 'w', encoding='utf-8'), ensure_ascii=False)
    json.dump({'version': version, 'driver': DRIVER, 'finished': datetime.datetime.utcnow().isoformat() + 'Z',
               'items': len(results), 'ok': sum(r['ok'] for r in results.values())},
              open(os.path.join(HERE, 'results', 'sqlserver_meta.json'), 'w'), indent=1)
    print('done:', sum(r['ok'] for r in results.values()), 'ok of', len(results), flush=True)


if __name__ == '__main__':
    main()
