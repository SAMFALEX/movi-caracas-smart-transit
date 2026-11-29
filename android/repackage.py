import sys,zipfile,pathlib,hashlib,re
base,resources,dist,out=map(pathlib.Path,sys.argv[1:])
with zipfile.ZipFile(resources) as r,zipfile.ZipFile(base) as old,zipfile.ZipFile(out,'w') as z:
    for i in r.infolist():
        z.writestr(i.filename,r.read(i.filename),compress_type=zipfile.ZIP_STORED if i.filename=='resources.arsc' else zipfile.ZIP_DEFLATED)
    dex=[i for i in old.namelist() if re.fullmatch(r'classes\d*\.dex',i)]
    if not dex: raise RuntimeError('Falta contenedor DEX original')
    for i in dex: z.writestr(i,old.read(i),compress_type=zipfile.ZIP_DEFLATED)
    for f in dist.rglob('*'):
        if f.is_file():z.write(f,'assets/www/'+f.relative_to(dist).as_posix(),compress_type=zipfile.ZIP_DEFLATED)
with zipfile.ZipFile(out) as z:
    data=z.read('assets/www/app.js')
    assert hashlib.sha256(data).digest()==hashlib.sha256((dist/'app.js').read_bytes()).digest()
    assert b'loginEmail' in data and b'Ruta interna IVIC' in data and b'makeToken' in data
    assert not any('/models/' in n or n.endswith(('jsQR.js','tf.min.js','coco-ssd.min.js')) for n in z.namelist())
print('APK ensamblado. app.js coincide con dist; login, QR y ruta incluidos.')
