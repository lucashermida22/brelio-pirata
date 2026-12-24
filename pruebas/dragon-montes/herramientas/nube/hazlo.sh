sed -E 's/\[\[[a-z_]+(\([0-9]+\))?\]\]//g' trazo.metal > trazo_cpp.h
L=$(python3 -c "import embreex,os;print(os.path.dirname(os.path.dirname(embreex.__file__))+'/embreex.libs')")
clang++ -std=c++20 -O3 -march=native -ffast-math -fno-finite-math-only -w -I/home/user/m/embree/include cpu.cpp -o cpu $L/libembree4-4aef3270.so.4 $L/libtbb-dcf63f8c.so.12 -Wl,-rpath,$L -lpthread
