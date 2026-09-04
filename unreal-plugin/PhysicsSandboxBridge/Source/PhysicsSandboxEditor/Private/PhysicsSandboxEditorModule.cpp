// Copyright Physics Playground Platform. All Rights Reserved.

#include "PhysicsSandboxEditorModule.h"

#define LOCTEXT_NAMESPACE "FPhysicsSandboxEditorModule"

void FPhysicsSandboxEditorModule::StartupModule()
{
	UE_LOG(LogTemp, Log, TEXT("PhysicsSandboxEditorModule initialized. Editor asset factories and inspectors registered."));
}

void FPhysicsSandboxEditorModule::ShutdownModule()
{
	UE_LOG(LogTemp, Log, TEXT("PhysicsSandboxEditorModule shutdown."));
}

#undef LOCTEXT_NAMESPACE

IMPLEMENT_MODULE(FPhysicsSandboxEditorModule, PhysicsSandboxEditor)
