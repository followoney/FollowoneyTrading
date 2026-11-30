import numpy as np
def agg(X,k):
    n=len(X)//k*k; Y=X[:n].reshape(-1,k,6); return np.c_[Y[:,0,0],Y[:,0,1],Y[:,:,2].max(1),Y[:,:,3].min(1),Y[:,-1,4],Y[:,:,5].sum(1)]
