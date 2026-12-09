import { Request,Response } from 'express';

const getHealth=(req:Request,res:Response)=>{
    try{
        return res.status(200).json({
            success:true,
            message:"AI Push-Up Coach Api is running"
        })
    }
    catch(err){
        return res.status(500).json({
            success:false,
            message:"Server Error"
        });
        }
}
export {getHealth};