// Keep the running instance intact when a launcher is opened twice.
export async function listenError(error, port, merchant = false) {
  const url = 'http://127.0.0.1:' + port + '/';
  if (error.code === 'EADDRINUSE') {
    const title = merchant ? '商家登录' : '登录';
    try {
      const response = await fetch(url + 'login.html', {
        redirect: 'error', signal: AbortSignal.timeout(2500)
      });
      if (response.ok && (await response.text()).includes('<title>' + title + ' · KikiBuddy</title>')) {
        console.log('KikiBuddy ' + (merchant ? '商家后台' : '顾客商城') + '已在运行，请直接打开 ' + url);
        console.log('可以关闭这个重复启动的窗口。');
        return;
      }
    } catch {
      // A different service or a stalled listener may occupy the port.
    }
    console.error('端口 ' + port + ' 已被占用，未能确认是当前站点。请检查占用端口的程序。');
  } else {
    console.error('启动失败：' + error.message);
  }
  process.exitCode = 1;
}
