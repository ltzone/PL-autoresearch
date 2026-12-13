// Additional restrictions in the private, single-request, no-role Cloud Run service.
#include <errno.h>
#include <sys/resource.h>
#include <seccomp.h>
#include <unistd.h>
int main(void) {
  struct rlimit cpu = {25,26}, files = {0,0};
  if (setrlimit(RLIMIT_CPU,&cpu) || setrlimit(RLIMIT_FSIZE,&files)) return 70;
  scmp_filter_ctx filter = seccomp_init(SCMP_ACT_ALLOW);
  if (!filter) return 70;
  int deny[] = { SCMP_SYS(socket), SCMP_SYS(connect), SCMP_SYS(ptrace),
    SCMP_SYS(process_vm_readv), SCMP_SYS(process_vm_writev), SCMP_SYS(io_uring_setup) };
  for (unsigned i=0; i<sizeof(deny)/sizeof(deny[0]); ++i)
    if (seccomp_rule_add(filter,SCMP_ACT_ERRNO(EPERM),deny[i],0)) return 70;
  if (seccomp_load(filter)) return 70;
  execl("/lean/bin/lean","lean","-j1","-M1536","--stdin",(char*)0);
  return 71;
}
